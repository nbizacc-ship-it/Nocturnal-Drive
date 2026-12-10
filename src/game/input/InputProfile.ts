import type { CameraMode, QualityPreset } from '../config';

export type InputPlatform = 'pc' | 'phone' | 'playstation';
export type TouchSteeringStyle = 'wheel' | 'joystick';

export interface PlatformDetectionEnvironment {
  hasTouch: boolean;
  coarsePointer: boolean;
  viewportWidth: number;
  connectedGamepadCount: number;
}

export function detectRecommendedPlatform(
  env?: Partial<PlatformDetectionEnvironment>,
): InputPlatform {
  const isNativeAndroid =
    env === undefined &&
    typeof window !== 'undefined' &&
    Boolean(
      (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
        ?.isNativePlatform?.(),
    );

  const hasTouch =
    env?.hasTouch ??
    (isNativeAndroid || (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0));
  const coarsePointer =
    env?.coarsePointer ??
    (isNativeAndroid ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches));
  const viewportWidth =
    env?.viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 1440);
  const connectedGamepadCount =
    env?.connectedGamepadCount ??
    (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
      ? Array.from(navigator.getGamepads() ?? []).filter(Boolean).length
      : 0);

  if (connectedGamepadCount > 0) {
    return 'playstation';
  }
  if (hasTouch && (coarsePointer || viewportWidth <= 960)) {
    return 'phone';
  }
  return 'pc';
}

export interface KeyboardBindings {
  throttle: string;
  brake: string;
  steerLeft: string;
  steerRight: string;
  handbrake: string;
  camera: string;
  reset: string;
  pause: string;
}

export interface GamepadBindings {
  steerAxis: number;
  accelerateButton: number;
  brakeButton: number;
  handbrakeButton: number;
  cameraButton: number;
  resetButton: number;
  pauseButton: number;
  confirmButton: number;
}

export interface StoredPreferences {
  platformSelected: InputPlatform | null;
  touchSteeringStyle: TouchSteeringStyle;
  steeringSensitivity: number;
  gamepadDeadzone: number;
  gamepadSensitivity: number;
  quality: QualityPreset | null;
  cameraMode: CameraMode;
  cameraShake: boolean;
  showSpeedometer: boolean;
  rainIntensity: number;
  windshieldWipers: boolean;
  radioPower: boolean;
  radioVolume: number;
  audioEnabled: boolean;
  carAudioVolume: number;
  keyboardBindings: KeyboardBindings;
  gamepadBindings: GamepadBindings;
}

const STORAGE_KEY = 'nocturnal-asphalt:prefs:v1';

export function clampSensitivity(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1.8, Math.max(0.5, value));
}

export function clampDeadzone(value: number): number {
  if (!Number.isFinite(value)) return 0.1;
  return Math.min(0.3, Math.max(0.03, value));
}

export function clampVolumePercent(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function loadStoredPreferences(
  defaults: StoredPreferences,
): StoredPreferences {
  if (typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      ...defaults,
      ...parsed,
      steeringSensitivity: clampSensitivity(
        parsed.steeringSensitivity ?? defaults.steeringSensitivity,
      ),
      gamepadDeadzone: clampDeadzone(parsed.gamepadDeadzone ?? defaults.gamepadDeadzone),
      gamepadSensitivity: clampSensitivity(
        parsed.gamepadSensitivity ?? defaults.gamepadSensitivity,
      ),
      radioVolume: clampVolumePercent(parsed.radioVolume ?? defaults.radioVolume, defaults.radioVolume),
      carAudioVolume: clampVolumePercent(
        parsed.carAudioVolume ?? defaults.carAudioVolume,
        defaults.carAudioVolume,
      ),
      keyboardBindings: {
        ...defaults.keyboardBindings,
        ...(parsed.keyboardBindings ?? {}),
      },
      gamepadBindings: {
        ...defaults.gamepadBindings,
        ...(parsed.gamepadBindings ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function saveStoredPreferences(prefs: StoredPreferences): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
