import { NightDriveAudio } from '../audio/NightDriveAudio';
import { radioController } from '../audio/radioController';
import { loadAllGameAssets, type LoadedGameAssets } from './assets/GameAssetLoader';
import {
  getNextCameraMode,
  QUALITY_PROFILES,
  ROAD_CONFIG,
  VEHICLE_CONFIG,
  type CameraMode,
  type QualityPreset,
} from './config';
import { computeCircuitProgress } from './environment/WorldCircuit';
import {
  createWorldStreamer,
  type WorldStreamer,
} from './environment/WorldStreamer';
import { InputManager } from './input/InputManager';
import type { InputPlatform } from './input/InputProfile';
import type { TouchInput } from './input/TouchInput';
import { createPhysicsWorld, type PhysicsWorldContext } from './physics/createPhysicsWorld';
import { createScene, type SceneContext } from './scene/createScene';
import { probeWebGpuAdapterAvailability } from './scene/hardwareCapabilities';
import {
  hasSavedQualityPreference,
  syncBodyDatasetState,
  useGameStore,
  type GamePhase,
} from './stateMachine';
import { TrafficManager } from './traffic/TrafficManager';
import { ChaseCamera } from './vehicle/ChaseCamera';
import { createSkidMarksSystem, type SkidMarksSystem } from './vehicle/SkidMarksSystem';
import { VehicleController } from './vehicle/VehicleController';
import { createWeatherSystem, type WeatherSystem } from './weather/WeatherSystem';

const FIXED_DT = 1 / 60;

export class GameRuntime {
  private sceneCtx: SceneContext | null = null;
  private assets: LoadedGameAssets | null = null;
  private physicsCtx: PhysicsWorldContext | null = null;
  private streetEnv: WorldStreamer | null = null;
  private weather: WeatherSystem | null = null;
  private vehicle: VehicleController | null = null;
  private traffic: TrafficManager | null = null;
  private skidMarks: SkidMarksSystem | null = null;
  private audio: NightDriveAudio | null = null;
  private chaseCam: ChaseCamera | null = null;
  private input: InputManager | null = null;

  private frameId = 0;
  private isSoftwareTimeout = false;
  private disposed = false;
  private accumulator = 0;
  private elapsedTime = 0;
  private lastTime = 0;
  private lastHudEmit = 0;
  private lastPerfEmit = 0;
  private perfFrameCount = 0;
  private perfAccumMs = 0;
  private envUpdateCounter = 0;
  private prevLightningFlash = 0;
  private gamepadNoticeTimer = 0;
  private readonly onVisibilityChangeBound: () => void;

  constructor(private readonly container: HTMLElement) {
    this.onVisibilityChangeBound = () => {
      if (document.hidden) {
        const { phase } = useGameStore.getState();
        if (phase === 'playing') {
          this.pause();
        }
      }
    };
  }

  public async init(autostart: boolean): Promise<void> {
    const store = useGameStore.getState();
    store.setPhase('loading');
    syncBodyDatasetState('loading');

    try {
      this.input = new InputManager({
        keyboardBindings: store.settings.keyboardBindings,
        gamepadBindings: store.settings.gamepadBindings,
        gamepadCallbacks: {
          onConnect: (info) => {
            useGameStore.getState().setConnectedGamepad(info);
            this.pushGamepadNotice(
              info.isPlayStation
                ? `PlayStation controller connected (${info.id.slice(0, 32)})`
                : `Controller connected (${info.id.slice(0, 32)})`,
            );
          },
          onDisconnect: () => {
            useGameStore.getState().setConnectedGamepad(null);
            this.pushGamepadNotice('Controller disconnected — keyboard/touch ready');
          },
        },
      });
      this.syncInputPreferences();

      this.sceneCtx = createScene(this.container, store.settings.quality, () => {
        useGameStore.getState().setError('WebGL context was lost. Please reload the page.');
        syncBodyDatasetState('error');
      });

      const caps = this.sceneCtx.hardwareCapabilities;
      if (!hasSavedQualityPreference()) {
        store.updateSettings({ quality: caps.recommendedQuality }, false);
        this.sceneCtx.applyQuality(caps.recommendedQuality);
      }
      store.setHardwareCapabilities(caps);
      store.setConnectedGamepad(this.input.getConnectedGamepadInfo());

      void probeWebGpuAdapterAvailability().then((available) => {
        if (this.disposed) return;
        const current = useGameStore.getState().hardwareCapabilities;
        if (current) {
          useGameStore.getState().setHardwareCapabilities({
            ...current,
            webgpuAdapterAvailable: available,
          });
        }
      });

      const [assets, physicsCtx] = await Promise.all([
        loadAllGameAssets(this.sceneCtx.renderer),
        createPhysicsWorld(),
      ]);
      if (this.disposed) {
        assets.dispose();
        physicsCtx.dispose();
        return;
      }

      this.assets = assets;
      this.physicsCtx = physicsCtx;

      // Apply authentic nighttime urban HDRI PMREM (modern_buildings_night_2k.hdr)
      this.sceneCtx.applyNightEnvironment(assets.nightHdriEnvMap);

      this.streetEnv = createWorldStreamer(
        this.sceneCtx.scene,
        this.sceneCtx.renderer,
        assets,
        this.physicsCtx.world,
        this.physicsCtx.RAPIER,
        this.sceneCtx.isSoftwareGl,
      );
      this.applyStreetReflectionProfile(store.settings.quality);

      this.weather = createWeatherSystem(
        this.sceneCtx.scene,
        this.sceneCtx.isSoftwareGl,
        (intensity) => {
          if (useGameStore.getState().phase === 'playing') {
            this.audio?.triggerThunder(Math.max(0.35, intensity));
          }
        },
      );
      this.vehicle = new VehicleController(
        this.physicsCtx.RAPIER,
        this.physicsCtx.world,
        this.sceneCtx.scene,
        assets.heroCoupe,
        this.sceneCtx.isSoftwareGl,
      );
      this.traffic = new TrafficManager(
        this.physicsCtx.RAPIER,
        this.physicsCtx.world,
        this.sceneCtx.scene,
        assets,
      );
      this.skidMarks = createSkidMarksSystem(this.sceneCtx.scene);
      this.audio = new NightDriveAudio();
      this.chaseCam = new ChaseCamera(this.sceneCtx.camera);

      if (!this.sceneCtx.isSoftwareGl) {
        this.sceneCtx.renderer.compile(this.sceneCtx.scene, this.sceneCtx.camera);
      }

      document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

      if (autostart) {
        this.chaseCam.snapToChase(this.vehicle.visual.root);
      } else {
        this.chaseCam.updateTitleShowcase(this.vehicle.visual.root, 0);
      }

      // Populate initial dynamic CubeCamera reflection on hardware GPUs (skip 6-face render on SwiftShader)
      if (!this.sceneCtx.isSoftwareGl) {
        this.vehicle.visual.updateEnvironment(this.sceneCtx.renderer, this.sceneCtx.scene);
      }

      // Synchronously update environment/weather and draw first complete frame before revealing title/game
      const activeQuality = useGameStore.getState().settings.quality;
      this.applyStreetReflectionProfile(activeQuality);
      const initPos = this.vehicle.getPosition();
      const initProfile = QUALITY_PROFILES[activeQuality];
      this.sceneCtx.updateMoonAnchor(initPos.x, initPos.z);
      this.streetEnv.update(
        initPos.z,
        0,
        store.settings.rainIntensity,
        initProfile.streetlightLights,
      );
      this.weather.update(
        this.sceneCtx.camera.position,
        this.vehicle.visual.root.position,
        this.vehicle.visual.root.quaternion,
        0,
        store.settings.rainIntensity,
        initProfile.maxRainDrops,
        0,
      );
      this.streetEnv.wetAsphalt.renderReflection(
        this.sceneCtx.renderer,
        this.sceneCtx.scene,
        this.sceneCtx.camera,
        this.streetEnv.roadMesh,
        this.streetEnv.reflectionSkipObjects,
      );
      this.sceneCtx.renderFrame();

      const res = this.sceneCtx.getRenderResolutionPx();
      useGameStore.getState().setFrameStats({
        fps: 0,
        frameTimeMs: 0,
        renderResolution: `${res.width}x${res.height}`,
      });

      this.setPhase(autostart ? 'playing' : 'title');

      this.lastTime = performance.now();
      this.lastPerfEmit = this.lastTime;
      this.scheduleNextTick();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize 3D runtime.';
      useGameStore.getState().setError(msg);
      syncBodyDatasetState('error');
    }
  }

  private applyStreetReflectionProfile(preset: QualityPreset): void {
    if (!this.streetEnv || !this.sceneCtx) return;
    const profile = QUALITY_PROFILES[preset];
    this.streetEnv.wetAsphalt.setReflectionEnabled(profile.reflectionEnabled);
    this.streetEnv.wetAsphalt.setResolution(
      this.sceneCtx.isSoftwareGl ? Math.min(256, profile.reflectionWidth) : profile.reflectionWidth,
      this.sceneCtx.isSoftwareGl ? Math.min(144, profile.reflectionHeight) : profile.reflectionHeight,
    );
  }

  private setPhase(phase: GamePhase): void {
    useGameStore.getState().setPhase(phase);
    syncBodyDatasetState(phase);
  }

  public start(): void {
    if (!this.vehicle || !this.chaseCam) return;
    this.input?.clear();
    const { settings } = useGameStore.getState();
    useGameStore.getState().setSettingsOpen(false);
    this.chaseCam.snapToChase(this.vehicle.visual.root);
    this.audio?.unlock();
    this.audio?.setEnabled(settings.audioEnabled);
    this.audio?.setVolume(settings.carAudioVolume / 100);
    void radioController.startOnDriveEntry();
    if (settings.platform === 'phone' && typeof document !== 'undefined') {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && typeof rootEl.requestFullscreen === 'function') {
        void rootEl.requestFullscreen().catch(() => {});
      }
      const orientation = (
        screen as Screen & { orientation?: { lock?: (mode: string) => Promise<void> } }
      ).orientation;
      if (orientation && typeof orientation.lock === 'function') {
        void orientation.lock('landscape').catch(() => {});
      }
    }
    this.setPhase('playing');
  }

  public pause(): void {
    const { phase, settings } = useGameStore.getState();
    if (phase !== 'playing') return;
    this.input?.clear();
    this.audio?.update(
      {
        speedMs: 0,
        throttle: 0,
        driftFactor: 0,
        inPuddle: false,
        isPaused: true,
      },
      settings.rainIntensity,
      settings.cameraMode,
    );
    this.setPhase('paused');
  }

  public resume(): void {
    const { phase, settings } = useGameStore.getState();
    if (phase !== 'paused') return;
    this.input?.clear();
    useGameStore.getState().setSettingsOpen(false);
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.audio?.unlock();
    this.audio?.setEnabled(settings.audioEnabled);
    this.audio?.setVolume(settings.carAudioVolume / 100);
    this.setPhase('playing');
  }

  public returnToTitle(): void {
    this.input?.clear();
    useGameStore.getState().setSettingsOpen(false);
    const { settings } = useGameStore.getState();
    this.audio?.update(
      {
        speedMs: 0,
        throttle: 0,
        driftFactor: 0,
        inPuddle: false,
        isPaused: true,
      },
      settings.rainIntensity,
      settings.cameraMode,
    );
    this.vehicle?.reset();
    this.streetEnv?.reset();
    this.skidMarks?.reset();
    this.physicsCtx?.syncGroundToZ(VEHICLE_CONFIG.spawnPosition.z);
    this.envUpdateCounter = 0;
    this.setPhase('title');
  }

  public resetVehicle(): void {
    if (!this.vehicle || !this.chaseCam) return;
    this.vehicle.reset();
    this.streetEnv?.reset();
    this.skidMarks?.reset();
    this.physicsCtx?.syncGroundToZ(VEHICLE_CONFIG.spawnPosition.z);
    this.chaseCam.snapToChase(this.vehicle.visual.root);
    this.envUpdateCounter = 0;
    this.emitHud(performance.now(), true);
  }

  public setPlatform(platform: InputPlatform): void {
    useGameStore.getState().updateSettings({ platform });
    this.syncInputPreferences();
  }

  public syncInputPreferences(): void {
    if (!this.input) return;
    const { settings } = useGameStore.getState();
    this.input.touch.setSensitivity(settings.steeringSensitivity);
    this.input.gamepad.setCalibration(settings.gamepadDeadzone, settings.gamepadSensitivity);
    this.input.keyboard.setBindings(settings.keyboardBindings);
    this.input.gamepad.setBindings(settings.gamepadBindings);
  }

  public suspendKeyboardCapture(suspended: boolean): void {
    this.input?.keyboard.setCaptureSuspended(suspended);
  }

  public getTouchInput(): TouchInput | null {
    return this.input?.touch ?? null;
  }

  private pushGamepadNotice(message: string): void {
    useGameStore.getState().setGamepadNotice(message);
    if (this.gamepadNoticeTimer) {
      window.clearTimeout(this.gamepadNoticeTimer);
    }
    this.gamepadNoticeTimer = window.setTimeout(() => {
      if (!this.disposed) {
        useGameStore.getState().setGamepadNotice(null);
      }
    }, 4500);
  }

  public setQuality(preset: QualityPreset): void {
    useGameStore.getState().updateSettings({ quality: preset });
    this.sceneCtx?.applyQuality(preset);
    this.applyStreetReflectionProfile(preset);
  }

  public setCameraMode(mode: CameraMode): void {
    useGameStore.getState().updateSettings({ cameraMode: mode });
  }

  public toggleCameraMode(): void {
    const current = useGameStore.getState().settings.cameraMode;
    this.setCameraMode(getNextCameraMode(current));
  }

  private scheduleNextTick(): void {
    if (this.disposed || !this.sceneCtx) return;

    if (this.sceneCtx.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) {
          this.tick(performance.now());
        }
      });
    } else {
      this.isSoftwareTimeout = false;
      this.frameId = requestAnimationFrame((now) => this.tick(now));
    }
  }

  private afterDraw(cb: () => void): void {
    if (!this.sceneCtx) return;
    const gl = this.sceneCtx.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function'
      ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      : null;

    if (sync) {
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.isSoftwareTimeout = true;
          this.frameId = window.setTimeout(poll, 10);
        } else {
          gl.deleteSync(sync);
          this.isSoftwareTimeout = true;
          this.frameId = window.setTimeout(cb, 150);
        }
      };
      this.isSoftwareTimeout = true;
      this.frameId = window.setTimeout(poll, 10);
    } else {
      this.isSoftwareTimeout = true;
      this.frameId = window.setTimeout(cb, 150);
    }
  }

  private tick(now: number): void {
    if (this.disposed || !this.sceneCtx || !this.physicsCtx || !this.vehicle || !this.chaseCam || !this.input) {
      return;
    }

    const rawDeltaMs = Math.max(0, now - this.lastTime);
    const maxDt = this.sceneCtx.isSoftwareGl ? 0.18 : 0.05;
    const frameDt = Math.min(rawDeltaMs / 1000, maxDt);
    this.lastTime = now;

    this.input.pollFrame();
    const state = useGameStore.getState();

    // Update live controller calibration sample only when the Platform & Controls tab is visible
    if (state.settingsOpen && state.settingsTab === 'controls') {
      state.setCalibrationSample(this.input.getCalibrationSample());
    }

    if (state.phase === 'title') {
      const nav = this.input.consumeGamepadMenuNav();
      if (nav.confirm || nav.up || nav.down || nav.left || nav.right) {
        window.dispatchEvent(new CustomEvent('nocturnal:gamepad-nav', { detail: nav }));
      }
      this.input.clearJustPressed();
    } else if (state.phase === 'playing') {
      if (this.input.consumeAction('pause')) {
        this.pause();
      } else {
        if (this.input.consumeAction('reset')) {
          this.resetVehicle();
        }
        if (this.input.consumeAction('camera')) {
          this.toggleCameraMode();
        }
      }
    } else if (state.phase === 'paused') {
      if (this.input.consumeAction('pause')) {
        if (state.settingsOpen) {
          useGameStore.getState().setSettingsOpen(false);
        } else {
          this.resume();
        }
      }
      this.input.clearJustPressed();
    }

    const currentPhase = useGameStore.getState().phase;
    const settings = useGameStore.getState().settings;
    const profile = QUALITY_PROFILES[settings.quality];

    let speedMs = 0;
    let driftFactor = 0;

    if (currentPhase === 'playing') {
      this.elapsedTime += frameDt;
      const drivingInput = this.input.getDrivingState();
      const maxAccum = this.sceneCtx.isSoftwareGl ? 0.24 : 0.1;
      this.accumulator = Math.min(this.accumulator + frameDt, maxAccum);

      while (this.accumulator >= FIXED_DT) {
        const heroPos = this.vehicle.getPosition();
        this.physicsCtx.syncGroundToZ(heroPos.z);
        this.traffic?.update(heroPos.x, heroPos.z, FIXED_DT);
        this.vehicle.stepPhysics(
          drivingInput,
          FIXED_DT,
          settings.rainIntensity,
          this.streetEnv?.getWorldOriginZ() ?? 0,
        );
        this.physicsCtx.world.step();
        this.accumulator -= FIXED_DT;
      }

      // Atomic floating-origin rebase beyond threshold so physics & shaders remain jitter-free across 120 km
      const postStepPos = this.vehicle.getPosition();
      if (Math.abs(postStepPos.z) > ROAD_CONFIG.rebaseThresholdMeters) {
        this.rebaseAll(-postStepPos.z);
      }

      this.vehicle.syncVisual(frameDt);
      const telemetry = this.vehicle.getTelemetry();
      speedMs = telemetry.speedMs;
      driftFactor = telemetry.driftFactor;

      this.skidMarks?.update(
        this.vehicle.visual.root.position,
        this.vehicle.visual.root.quaternion,
        telemetry.speedMs,
        telemetry.driftFactor,
        telemetry.isBraking,
      );

      this.audio?.setEnabled(settings.audioEnabled);
      this.audio?.setVolume(settings.carAudioVolume / 100);
      this.audio?.update(
        {
          speedMs: telemetry.speedMs,
          throttle: drivingInput.throttle,
          driftFactor: telemetry.driftFactor,
          inPuddle: telemetry.inPuddle,
          isPaused: false,
        },
        settings.rainIntensity,
        settings.cameraMode,
      );

      this.chaseCam.updateDriving(
        this.vehicle.visual.root,
        settings.cameraMode,
        telemetry.speedMs,
        telemetry.steerSmoothed,
        settings.cameraShake,
        frameDt,
      );

      this.emitHud(now, false);
    } else if (currentPhase === 'title') {
      this.elapsedTime += frameDt;
      const heroPos = this.vehicle.getPosition();
      this.traffic?.update(heroPos.x, heroPos.z, frameDt);
      this.chaseCam.updateTitleShowcase(this.vehicle.visual.root, frameDt);
    }

    const pos = this.vehicle.getPosition();
    const envDt = currentPhase === 'paused' ? 0 : frameDt;
    this.sceneCtx.updateMoonAnchor(pos.x, pos.z);
    this.streetEnv?.update(
      pos.z,
      this.elapsedTime,
      settings.rainIntensity,
      profile.streetlightLights,
    );
    this.weather?.update(
      this.sceneCtx.camera.position,
      this.vehicle.visual.root.position,
      this.vehicle.visual.root.quaternion,
      speedMs,
      settings.rainIntensity,
      profile.maxRainDrops,
      envDt,
      driftFactor,
    );

    const flash = this.weather?.getLightningFlash() ?? 0;
    this.prevLightningFlash = flash;

    if (!this.sceneCtx.isSoftwareGl) {
      if (this.envUpdateCounter % 4 === 0 || flash > 0.35) {
        this.vehicle.visual.updateEnvironment(this.sceneCtx.renderer, this.sceneCtx.scene);
      }
      this.envUpdateCounter++;
    }

    if (this.streetEnv) {
      const shouldRenderReflection =
        currentPhase !== 'paused' &&
        (!this.sceneCtx.isSoftwareGl || this.envUpdateCounter % 3 === 0);
      if (shouldRenderReflection) {
        this.streetEnv.wetAsphalt.renderReflection(
          this.sceneCtx.renderer,
          this.sceneCtx.scene,
          this.sceneCtx.camera,
          this.streetEnv.roadMesh,
          this.streetEnv.reflectionSkipObjects,
        );
      }
      if (this.sceneCtx.isSoftwareGl) {
        this.envUpdateCounter++;
      }
    }

    this.sceneCtx.renderFrame();

    // Update throttled frame timing diagnostics every ~650ms
    this.perfFrameCount++;
    this.perfAccumMs += rawDeltaMs;
    if (now - this.lastPerfEmit >= 650 && this.perfFrameCount > 0) {
      const avgMs = this.perfAccumMs / this.perfFrameCount;
      const fps = avgMs > 0 ? Math.round(1000 / avgMs) : 0;
      const res = this.sceneCtx.getRenderResolutionPx();
      useGameStore.getState().setFrameStats({
        fps,
        frameTimeMs: Number(avgMs.toFixed(1)),
        renderResolution: `${res.width}x${res.height}`,
      });
      this.lastPerfEmit = now;
      this.perfFrameCount = 0;
      this.perfAccumMs = 0;
    }

    this.scheduleNextTick();
  }

  private rebaseAll(deltaZ: number): void {
    this.vehicle?.rebase(deltaZ);
    this.streetEnv?.rebase(deltaZ);
    this.traffic?.rebase(deltaZ);
    this.weather?.rebase(deltaZ);
    this.skidMarks?.rebase(deltaZ);
    this.chaseCam?.rebase(deltaZ);
    const rebasedPos = this.vehicle?.getPosition();
    this.physicsCtx?.syncGroundToZ(rebasedPos?.z ?? 0);
  }

  private emitHud(now: number, force: boolean): void {
    if (!this.vehicle) return;
    if (!force && now - this.lastHudEmit < 100) return;
    this.lastHudEmit = now;

    const t = this.vehicle.getTelemetry();
    const pos = this.vehicle.getPosition();
    const worldOriginZ = this.streetEnv?.getWorldOriginZ() ?? 0;
    const { circuitKm, districtLabel } = computeCircuitProgress(
      t.distanceMeters,
      pos.z,
      worldOriginZ,
    );
    const driftRounded = Math.round(t.driftFactor * 100) / 100;

    const prev = useGameStore.getState().hud;
    if (
      prev.speedKmh !== t.speedKmh ||
      prev.gear !== t.gear ||
      prev.distanceMeters !== t.distanceMeters ||
      prev.isBraking !== t.isBraking ||
      prev.districtLabel !== districtLabel ||
      prev.circuitKm !== circuitKm ||
      prev.driftFactor !== driftRounded
    ) {
      useGameStore.getState().setHud({
        speedKmh: t.speedKmh,
        gear: t.gear,
        distanceMeters: t.distanceMeters,
        isBraking: t.isBraking,
        districtLabel,
        circuitKm,
        driftFactor: driftRounded,
      });
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.gamepadNoticeTimer) {
      window.clearTimeout(this.gamepadNoticeTimer);
    }
    if (this.isSoftwareTimeout) {
      clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);

    if (this.sceneCtx && this.vehicle) {
      this.vehicle.dispose(this.sceneCtx.scene);
    }
    this.skidMarks?.dispose();
    this.audio?.dispose();
    this.traffic?.dispose();
    this.weather?.dispose();
    this.streetEnv?.dispose();
    this.assets?.dispose();
    this.physicsCtx?.dispose();
    this.input?.dispose();
    this.sceneCtx?.dispose();

    this.skidMarks = null;
    this.audio = null;
    this.traffic = null;
    this.vehicle = null;
    this.weather = null;
    this.streetEnv = null;
    this.assets = null;
    this.physicsCtx = null;
    this.input = null;
    this.sceneCtx = null;
    this.chaseCam = null;
  }
}
