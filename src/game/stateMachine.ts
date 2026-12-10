import { create } from 'zustand';
import type { YouTubeRadioTrack } from '../audio/youtubeApi';
import type { CameraMode, QualityPreset } from './config';
import type {
  ConnectedGamepadInfo,
  GamepadCalibrationSample,
} from './input/GamepadInput';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_KEYBOARD_BINDINGS,
} from './input/InputBindings';
import {
  detectRecommendedPlatform,
  loadStoredPreferences,
  saveStoredPreferences,
  type GamepadBindings,
  type InputPlatform,
  type KeyboardBindings,
  type StoredPreferences,
  type TouchSteeringStyle,
} from './input/InputProfile';
import type { HardwareCapabilities } from './scene/hardwareCapabilities';

export type GamePhase = 'loading' | 'title' | 'playing' | 'paused' | 'error';
export type SettingsTab = 'graphics' | 'controls' | 'compatibility';

export interface GameSettings {
  quality: QualityPreset;
  cameraMode: CameraMode;
  cameraShake: boolean;
  showSpeedometer: boolean;
  rainIntensity: number; // 0..1
  windshieldWipers: boolean;
  radioPower: boolean;
  radioVolume: number; // 0..100
  audioEnabled: boolean;
  carAudioVolume: number; // 0..100
  platform: InputPlatform;
  recommendedPlatform: InputPlatform;
  touchSteeringStyle: TouchSteeringStyle;
  steeringSensitivity: number;
  gamepadDeadzone: number;
  gamepadSensitivity: number;
  keyboardBindings: KeyboardBindings;
  gamepadBindings: GamepadBindings;
}

export interface HudSnapshot {
  speedKmh: number;
  gear: string;
  distanceMeters: number;
  isBraking: boolean;
  districtLabel: string;
  circuitKm: number;
  driftFactor: number;
}

export type RadioAuthStatus =
  | 'signed-out'
  | 'signing-in'
  | 'loading-tracks'
  | 'connected'
  | 'needs-token'
  | 'error';

export type RadioPlaybackState =
  | 'idle'
  | 'loading'
  | 'buffering'
  | 'playing'
  | 'paused'
  | 'error';

export interface RadioSnapshot {
  authStatus: RadioAuthStatus;
  userName: string | null;
  userEmail: string | null;
  tracks: YouTubeRadioTrack[];
  currentIndex: number;
  powerOn: boolean;
  shuffle: boolean;
  playbackState: RadioPlaybackState;
  error: string | null;
}

export interface FrameStatsSnapshot {
  fps: number;
  frameTimeMs: number;
  renderResolution: string;
}

export interface GameStoreState {
  phase: GamePhase;
  settingsOpen: boolean;
  settingsTab: SettingsTab;
  errorMessage: string | null;
  settings: GameSettings;
  hud: HudSnapshot;
  radio: RadioSnapshot;
  connectedGamepad: ConnectedGamepadInfo | null;
  gamepadNotice: string | null;
  calibrationSample: GamepadCalibrationSample;
  hardwareCapabilities: HardwareCapabilities | null;
  frameStats: FrameStatsSnapshot;
  setPhase: (phase: GamePhase) => void;
  setSettingsOpen: (open: boolean, tab?: SettingsTab) => void;
  setSettingsTab: (tab: SettingsTab) => void;
  setError: (message: string) => void;
  updateSettings: (partial: Partial<GameSettings>, persist?: boolean) => void;
  setHud: (hud: HudSnapshot) => void;
  setRadio: (partial: Partial<RadioSnapshot>) => void;
  setConnectedGamepad: (info: ConnectedGamepadInfo | null) => void;
  setGamepadNotice: (notice: string | null) => void;
  setCalibrationSample: (sample: GamepadCalibrationSample) => void;
  setHardwareCapabilities: (caps: HardwareCapabilities) => void;
  setFrameStats: (stats: FrameStatsSnapshot) => void;
}

const recommendedInitial = detectRecommendedPlatform();

const INITIAL_STORED: StoredPreferences = loadStoredPreferences({
  platformSelected: null,
  touchSteeringStyle: 'wheel',
  steeringSensitivity: 1.0,
  gamepadDeadzone: 0.1,
  gamepadSensitivity: 1.0,
  quality: null,
  cameraMode: 'chase',
  cameraShake: true,
  showSpeedometer: true,
  rainIntensity: 0.78,
  windshieldWipers: true,
  radioPower: true,
  radioVolume: 72,
  audioEnabled: true,
  carAudioVolume: 75,
  keyboardBindings: DEFAULT_KEYBOARD_BINDINGS,
  gamepadBindings: DEFAULT_GAMEPAD_BINDINGS,
});

const DEFAULT_SETTINGS: GameSettings = {
  quality: INITIAL_STORED.quality ?? 'medium',
  cameraMode: INITIAL_STORED.cameraMode,
  cameraShake: INITIAL_STORED.cameraShake,
  showSpeedometer: INITIAL_STORED.showSpeedometer,
  rainIntensity: INITIAL_STORED.rainIntensity,
  windshieldWipers: INITIAL_STORED.windshieldWipers,
  radioPower: INITIAL_STORED.radioPower,
  radioVolume: INITIAL_STORED.radioVolume,
  audioEnabled: INITIAL_STORED.audioEnabled,
  carAudioVolume: INITIAL_STORED.carAudioVolume,
  platform: INITIAL_STORED.platformSelected ?? recommendedInitial,
  recommendedPlatform: recommendedInitial,
  touchSteeringStyle: INITIAL_STORED.touchSteeringStyle,
  steeringSensitivity: INITIAL_STORED.steeringSensitivity,
  gamepadDeadzone: INITIAL_STORED.gamepadDeadzone,
  gamepadSensitivity: INITIAL_STORED.gamepadSensitivity,
  keyboardBindings: INITIAL_STORED.keyboardBindings,
  gamepadBindings: INITIAL_STORED.gamepadBindings,
};

function persistFromSettings(settings: GameSettings, hasExplicitQuality: boolean): void {
  saveStoredPreferences({
    platformSelected: settings.platform,
    touchSteeringStyle: settings.touchSteeringStyle,
    steeringSensitivity: settings.steeringSensitivity,
    gamepadDeadzone: settings.gamepadDeadzone,
    gamepadSensitivity: settings.gamepadSensitivity,
    quality: hasExplicitQuality ? settings.quality : INITIAL_STORED.quality,
    cameraMode: settings.cameraMode,
    cameraShake: settings.cameraShake,
    showSpeedometer: settings.showSpeedometer,
    rainIntensity: settings.rainIntensity,
    windshieldWipers: settings.windshieldWipers,
    radioPower: settings.radioPower,
    radioVolume: settings.radioVolume,
    audioEnabled: settings.audioEnabled,
    carAudioVolume: settings.carAudioVolume,
    keyboardBindings: settings.keyboardBindings,
    gamepadBindings: settings.gamepadBindings,
  });
}

const DEFAULT_HUD: HudSnapshot = {
  speedKmh: 0,
  gear: 'N',
  distanceMeters: 0,
  isBraking: false,
  districtLabel: 'Downtown Commercial',
  circuitKm: 0,
  driftFactor: 0,
};

const DEFAULT_RADIO: RadioSnapshot = {
  authStatus: 'signed-out',
  userName: null,
  userEmail: null,
  tracks: [],
  currentIndex: 0,
  powerOn: INITIAL_STORED.radioPower,
  shuffle: false,
  playbackState: 'idle',
  error: null,
};

export const useGameStore = create<GameStoreState>((set) => ({
  phase: 'loading',
  settingsOpen: false,
  settingsTab: 'graphics',
  errorMessage: null,
  settings: DEFAULT_SETTINGS,
  hud: DEFAULT_HUD,
  radio: DEFAULT_RADIO,
  connectedGamepad: null,
  gamepadNotice: null,
  calibrationSample: {
    connected: false,
    rawSteerAxis: 0,
    filteredSteer: 0,
    rawAccelerate: 0,
    rawBrake: 0,
    firstPressedButton: null,
  },
  hardwareCapabilities: null,
  frameStats: {
    fps: 0,
    frameTimeMs: 0,
    renderResolution: '—',
  },
  setPhase: (phase) => set({ phase }),
  setSettingsOpen: (settingsOpen, tab) =>
    set((state) => ({
      settingsOpen,
      settingsTab: tab ?? state.settingsTab,
    })),
  setSettingsTab: (settingsTab) => set({ settingsTab }),
  setError: (errorMessage) => set({ phase: 'error', errorMessage }),
  updateSettings: (partial, persist = true) =>
    set((state) => {
      const nextSettings: GameSettings = { ...state.settings, ...partial };
      if (persist) {
        persistFromSettings(nextSettings, partial.quality !== undefined);
      }
      return { settings: nextSettings };
    }),
  setHud: (hud) => set({ hud }),
  setRadio: (partial) =>
    set((state) => ({
      radio: { ...state.radio, ...partial },
    })),
  setConnectedGamepad: (connectedGamepad) => set({ connectedGamepad }),
  setGamepadNotice: (gamepadNotice) => set({ gamepadNotice }),
  setCalibrationSample: (calibrationSample) => set({ calibrationSample }),
  setHardwareCapabilities: (hardwareCapabilities) => set({ hardwareCapabilities }),
  setFrameStats: (frameStats) => set({ frameStats }),
}));

export function hasSavedQualityPreference(): boolean {
  return INITIAL_STORED.quality !== null;
}

export function syncBodyDatasetState(phase: GamePhase): void {
  if (typeof document !== 'undefined') {
    document.body.dataset.state = phase;
  }
}
