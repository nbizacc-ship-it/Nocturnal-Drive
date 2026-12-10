import type { CameraMode } from '../game/config';

export interface NightDriveAudioTelemetry {
  speedMs: number;
  throttle: number;
  driftFactor: number;
  inPuddle: boolean;
  isPaused: boolean;
}

/**
 * Procedural Web Audio synthesizer generating tactile night-driving feedback:
 * - Multi-harmonic sport coupe engine note & throttle load
 * - Wet-tarmac tire hiss, drift scrub, and puddle splash
 * - Continuous rain storm bed with hood-view cabin acoustic warmth
 * - Delayed low-frequency storm thunder rumbles synced to lightning bolts
 */
export class NightDriveAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private unlocked = false;
  private enabled = true;
  private volume = 0.65;
  private lastThunderMs = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
        this.setupGraph(this.ctx);
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
  }

  private setupGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = this.enabled ? this.volume : 0;
    master.connect(ctx.destination);
    this.masterGain = master;

    // 1. Engine oscillators + dynamic lowpass
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 260;
    engFilter.Q.value = 2.4;

    const engGain = ctx.createGain();
    engGain.gain.value = 0.05;

    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 58;

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 116;

    oscA.connect(engFilter);
    oscB.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(master);

    oscA.start();
    oscB.start();

    this.engineOscA = oscA;
    this.engineOscB = oscB;
    this.engineFilter = engFilter;
    this.engineGain = engGain;

    // 2. Shared looping white-noise buffer for rain pelt & wet tire spray
    const bufLen = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + white * 0.18) * 0.65));
    }

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.7;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.04;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this.rainFilter = rainFilter;
    this.rainGain = rainGain;

    const tireSrc = ctx.createBufferSource();
    tireSrc.buffer = noiseBuffer;
    tireSrc.loop = true;
    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = 'bandpass';
    tireFilter.frequency.value = 900;
    tireFilter.Q.value = 1.1;
    const tireGain = ctx.createGain();
    tireGain.gain.value = 0;
    tireSrc.connect(tireFilter);
    tireFilter.connect(tireGain);
    tireGain.connect(master);
    tireSrc.start();
    this.tireFilter = tireFilter;
    this.tireGain = tireGain;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        enabled ? this.volume : 0,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.min(1, Math.max(0, vol));
    if (this.ctx && this.masterGain && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  public triggerThunder(intensity = 0.8): void {
    if (!this.ctx || !this.masterGain || !this.enabled || !this.unlocked) return;
    const nowMs = performance.now();
    if (nowMs - this.lastThunderMs < 3500) return;
    this.lastThunderMs = nowMs;

    const t = this.ctx.currentTime + 0.25;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(68, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 2.2);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18 * intensity, t + 0.16);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.5);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 2.6);
  }

  public update(
    t: NightDriveAudioTelemetry,
    rainIntensity: number,
    cameraMode: CameraMode,
  ): void {
    if (!this.ctx || !this.unlocked || !this.enabled) return;
    const now = this.ctx.currentTime;

    if (t.isPaused) {
      this.engineGain?.gain.setTargetAtTime(0.005, now, 0.1);
      this.tireGain?.gain.setTargetAtTime(0, now, 0.1);
      this.rainGain?.gain.setTargetAtTime(0.015 * rainIntensity, now, 0.12);
      return;
    }

    const speedNorm = Math.min(1, t.speedMs / 52);
    const gearBand = (t.speedMs * 3.6) % 36;
    const rpmNorm = Math.min(1, 0.2 + (gearBand / 36) * 0.65 + t.throttle * 0.22 + speedNorm * 0.2);

    const baseFreq = 46 + rpmNorm * 112;
    this.engineOscA?.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOscB?.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.05);

    const isCabin = cameraMode === 'hood';
    this.engineFilter?.frequency.setTargetAtTime(
      (isCabin ? 240 : 340) + rpmNorm * (isCabin ? 420 : 620),
      now,
      0.06,
    );
    this.engineGain?.gain.setTargetAtTime(0.038 + t.throttle * 0.048 + speedNorm * 0.025, now, 0.06);

    // Rain ambience (hood view adds warmer cabin roof-rain filtering)
    this.rainFilter?.frequency.setTargetAtTime(isCabin ? 780 : 1450, now, 0.12);
    this.rainGain?.gain.setTargetAtTime(
      Math.max(0.005, rainIntensity * (isCabin ? 0.065 : 0.085)),
      now,
      0.1,
    );

    // Tire wet road hiss + puddle splash + drift scrub
    const tireLevel =
      speedNorm * (0.04 + rainIntensity * 0.045) +
      (t.inPuddle ? 0.055 * speedNorm : 0) +
      t.driftFactor * 0.085;
    this.tireFilter?.frequency.setTargetAtTime(
      760 + t.driftFactor * 950 + (t.inPuddle ? 320 : 0),
      now,
      0.06,
    );
    this.tireGain?.gain.setTargetAtTime(Math.min(0.18, tireLevel), now, 0.05);
  }

  public dispose(): void {
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
    } catch {
      // ignore stop errors
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.unlocked = false;
  }
}
