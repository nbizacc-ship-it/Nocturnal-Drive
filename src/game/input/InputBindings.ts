import type { GamepadBindings, KeyboardBindings } from './InputProfile';

export const DEFAULT_KEYBOARD_BINDINGS: KeyboardBindings = {
  throttle: 'KeyW',
  brake: 'KeyS',
  steerLeft: 'KeyA',
  steerRight: 'KeyD',
  handbrake: 'Space',
  camera: 'KeyC',
  reset: 'KeyR',
  pause: 'Escape',
};

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  steerAxis: 0,
  accelerateButton: 7, // R2
  brakeButton: 6, // L2
  handbrakeButton: 2, // Square
  cameraButton: 3, // Triangle
  resetButton: 1, // Circle
  pauseButton: 9, // Options
  confirmButton: 0, // Cross
};

export function formatKeyCodeLabel(code: string): string {
  if (code.startsWith('Key') && code.length === 4) {
    return code.slice(3);
  }
  if (code.startsWith('Digit') && code.length === 6) {
    return code.slice(5);
  }
  switch (code) {
    case 'Space':
      return 'Space';
    case 'Escape':
      return 'Esc';
    case 'ArrowUp':
      return 'Up';
    case 'ArrowDown':
      return 'Down';
    case 'ArrowLeft':
      return 'Left';
    case 'ArrowRight':
      return 'Right';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'Shift';
    default:
      return code;
  }
}

export function formatPlayStationButtonLabel(index: number): string {
  switch (index) {
    case 0:
      return 'Cross';
    case 1:
      return 'Circle';
    case 2:
      return 'Square';
    case 3:
      return 'Triangle';
    case 4:
      return 'L1';
    case 5:
      return 'R1';
    case 6:
      return 'L2';
    case 7:
      return 'R2';
    case 8:
      return 'Share / Create';
    case 9:
      return 'Options';
    case 10:
      return 'L3';
    case 11:
      return 'R3';
    case 12:
      return 'D-Pad Up';
    case 13:
      return 'D-Pad Down';
    case 14:
      return 'D-Pad Left';
    case 15:
      return 'D-Pad Right';
    default:
      return `Button ${index}`;
  }
}

export function applyAnalogDeadzone(
  rawValue: number,
  deadzone: number,
  sensitivity = 1,
): number {
  const clampedDz = Math.min(0.45, Math.max(0, deadzone));
  const abs = Math.abs(rawValue);
  if (abs <= clampedDz) {
    return 0;
  }
  const normalized = (abs - clampedDz) / Math.max(0.001, 1 - clampedDz);
  // Subtle non-linear response curve preserves center precision on highways
  const curved = Math.pow(Math.min(1, normalized), 1.18);
  const scaled = Math.min(1, curved * Math.max(0.4, sensitivity));
  return Math.sign(rawValue) * scaled;
}
