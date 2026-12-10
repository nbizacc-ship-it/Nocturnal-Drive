import { applyAnalogDeadzone, DEFAULT_GAMEPAD_BINDINGS } from './InputBindings';
import type { GamepadBindings } from './InputProfile';

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  mapping: string;
  axesCount: number;
  buttonsCount: number;
  isPlayStation: boolean;
  isStandardMapping: boolean;
}

export interface GamepadCalibrationSample {
  connected: boolean;
  rawSteerAxis: number;
  filteredSteer: number;
  rawAccelerate: number;
  rawBrake: number;
  firstPressedButton: number | null;
}

export type GamepadOneShotAction =
  | 'pause'
  | 'reset'
  | 'camera'
  | 'confirm'
  | 'navUp'
  | 'navDown'
  | 'navLeft'
  | 'navRight';

export interface GamepadConnectionCallbacks {
  onConnect?: (info: ConnectedGamepadInfo) => void;
  onDisconnect?: (lastId: string) => void;
}

export function inspectGamepadCapabilities(gp: Gamepad): ConnectedGamepadInfo {
  const isPlayStation = /DualSense|DualShock|PS4|PS5|054c|Sony|PLAYSTATION/i.test(gp.id);
  return {
    index: gp.index,
    id: gp.id,
    mapping: gp.mapping || 'non-standard',
    axesCount: gp.axes.length,
    buttonsCount: gp.buttons.length,
    isPlayStation,
    isStandardMapping: gp.mapping === 'standard',
  };
}

export class GamepadInput {
  private bindings: GamepadBindings;
  private deadzone = 0.1;
  private sensitivity = 1.0;
  private activeInfo: ConnectedGamepadInfo | null = null;
  private prevButtonStates: boolean[] = [];
  private callbacks: GamepadConnectionCallbacks;

  private readonly onConnectedBound: (e: GamepadEvent) => void;
  private readonly onDisconnectedBound: (e: GamepadEvent) => void;

  constructor(
    initialBindings: GamepadBindings = DEFAULT_GAMEPAD_BINDINGS,
    callbacks: GamepadConnectionCallbacks = {},
  ) {
    this.bindings = { ...initialBindings };
    this.callbacks = callbacks;

    this.onConnectedBound = (e: GamepadEvent) => {
      const info = inspectGamepadCapabilities(e.gamepad);
      this.activeInfo = info;
      this.prevButtonStates = [];
      this.callbacks.onConnect?.(info);
    };
    this.onDisconnectedBound = (e: GamepadEvent) => {
      const lastId = e.gamepad?.id ?? this.activeInfo?.id ?? 'Controller';
      if (!this.findFirstGamepad()) {
        this.activeInfo = null;
        this.prevButtonStates = [];
      }
      this.callbacks.onDisconnect?.(lastId);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this.onConnectedBound);
      window.addEventListener('gamepaddisconnected', this.onDisconnectedBound);
    }

    const existing = this.findFirstGamepad();
    if (existing) {
      this.activeInfo = inspectGamepadCapabilities(existing);
    }
  }

  public setCallbacks(callbacks: GamepadConnectionCallbacks): void {
    this.callbacks = callbacks;
  }

  public setBindings(bindings: GamepadBindings): void {
    this.bindings = { ...bindings };
  }

  public setCalibration(deadzone: number, sensitivity: number): void {
    this.deadzone = Math.min(0.3, Math.max(0.03, deadzone));
    this.sensitivity = Math.min(1.8, Math.max(0.5, sensitivity));
  }

  private findFirstGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const list = navigator.getGamepads();
    for (const gp of list) {
      if (gp && gp.connected) {
        return gp;
      }
    }
    return null;
  }

  public getConnectedInfo(): ConnectedGamepadInfo | null {
    const gp = this.findFirstGamepad();
    if (!gp) {
      this.activeInfo = null;
      return null;
    }
    if (!this.activeInfo || this.activeInfo.index !== gp.index || this.activeInfo.id !== gp.id) {
      this.activeInfo = inspectGamepadCapabilities(gp);
    }
    return this.activeInfo;
  }

  public sampleState(): {
    driving: { throttle: number; brake: number; steering: number; handbrake: boolean };
    justPressedActions: Set<GamepadOneShotAction>;
    calibration: GamepadCalibrationSample;
  } {
    const gp = this.findFirstGamepad();
    const justPressedActions = new Set<GamepadOneShotAction>();

    if (!gp) {
      this.prevButtonStates = [];
      return {
        driving: { throttle: 0, brake: 0, steering: 0, handbrake: false },
        justPressedActions,
        calibration: {
          connected: false,
          rawSteerAxis: 0,
          filteredSteer: 0,
          rawAccelerate: 0,
          rawBrake: 0,
          firstPressedButton: null,
        },
      };
    }

    const prevInfo = this.activeInfo;
    const currentInfo = inspectGamepadCapabilities(gp);
    if (!prevInfo) {
      this.activeInfo = currentInfo;
      this.callbacks.onConnect?.(currentInfo);
    } else {
      this.activeInfo = currentInfo;
    }

    const rawSteer = gp.axes[this.bindings.steerAxis] ?? 0;
    const filteredSteer = applyAnalogDeadzone(rawSteer, this.deadzone, this.sensitivity);

    const readTriggerOrBtn = (idx: number): number => {
      const btn = gp.buttons[idx];
      if (!btn) return 0;
      const val = typeof btn.value === 'number' ? btn.value : btn.pressed ? 1 : 0;
      return val > 0.04 ? Math.min(1, Math.max(0, val)) : 0;
    };

    const throttle = readTriggerOrBtn(this.bindings.accelerateButton);
    const brake = readTriggerOrBtn(this.bindings.brakeButton);
    const handbrake = Boolean(gp.buttons[this.bindings.handbrakeButton]?.pressed);

    // Detect rising edges for buttons & D-pad navigation
    let firstPressedButton: number | null = null;
    const currentStates: boolean[] = [];
    for (let i = 0; i < gp.buttons.length; i++) {
      const pressed = Boolean(gp.buttons[i]?.pressed || (gp.buttons[i]?.value ?? 0) > 0.55);
      currentStates[i] = pressed;
      if (pressed && firstPressedButton === null) {
        firstPressedButton = i;
      }
      const wasPressed = this.prevButtonStates[i] ?? false;
      if (pressed && !wasPressed) {
        if (i === this.bindings.pauseButton) justPressedActions.add('pause');
        if (i === this.bindings.resetButton) justPressedActions.add('reset');
        if (i === this.bindings.cameraButton) justPressedActions.add('camera');
        if (i === this.bindings.confirmButton) justPressedActions.add('confirm');
        if (i === 12) justPressedActions.add('navUp');
        if (i === 13) justPressedActions.add('navDown');
        if (i === 14) justPressedActions.add('navLeft');
        if (i === 15) justPressedActions.add('navRight');
      }
    }
    this.prevButtonStates = currentStates;

    return {
      driving: {
        throttle,
        brake,
        steering: filteredSteer,
        handbrake,
      },
      justPressedActions,
      calibration: {
        connected: true,
        rawSteerAxis: rawSteer,
        filteredSteer,
        rawAccelerate: throttle,
        rawBrake: brake,
        firstPressedButton,
      },
    };
  }

  public clear(): void {
    this.prevButtonStates = [];
  }

  public dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.onConnectedBound);
      window.removeEventListener('gamepaddisconnected', this.onDisconnectedBound);
    }
    this.prevButtonStates = [];
  }
}
