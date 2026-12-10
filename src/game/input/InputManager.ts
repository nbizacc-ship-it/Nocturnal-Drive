import {
  GamepadInput,
  type ConnectedGamepadInfo,
  type GamepadCalibrationSample,
  type GamepadConnectionCallbacks,
  type GamepadOneShotAction,
} from './GamepadInput';
import type { GamepadBindings, KeyboardBindings } from './InputProfile';
import { KeyboardInput } from './KeyboardInput';
import { TouchInput } from './TouchInput';

export interface DrivingInputState {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
}

export interface VehicleInputState {
  steering: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  cameraChange: boolean;
  reset: boolean;
  pause: boolean;
}

export type InputAction = 'pause' | 'reset' | 'camera' | 'start';

export function mergeVehicleAxes(sources: {
  keyboard: { throttle: number; brake: number; steering: number; handbrake: boolean };
  touch: { throttle: number; brake: number; steering: number; handbrake: boolean };
  gamepad: { throttle: number; brake: number; steering: number; handbrake: boolean };
}): DrivingInputState {
  const throttle = Math.min(
    1,
    Math.max(sources.keyboard.throttle, sources.touch.throttle, sources.gamepad.throttle),
  );
  const brake = Math.min(
    1,
    Math.max(sources.keyboard.brake, sources.touch.brake, sources.gamepad.brake),
  );

  // Pick whichever steering source has the strongest intentional input
  const candidates = [
    sources.keyboard.steering,
    sources.touch.steering,
    sources.gamepad.steering,
  ];
  let steer = 0;
  for (const c of candidates) {
    if (Math.abs(c) > Math.abs(steer)) {
      steer = c;
    }
  }
  steer = Math.min(1, Math.max(-1, steer));

  const handbrake =
    sources.keyboard.handbrake || sources.touch.handbrake || sources.gamepad.handbrake;

  return { throttle, brake, steer, handbrake };
}

export class InputManager {
  public readonly keyboard: KeyboardInput;
  public readonly touch: TouchInput;
  public readonly gamepad: GamepadInput;

  private pendingGamepadActions = new Set<GamepadOneShotAction>();
  private lastCalibration: GamepadCalibrationSample = {
    connected: false,
    rawSteerAxis: 0,
    filteredSteer: 0,
    rawAccelerate: 0,
    rawBrake: 0,
    firstPressedButton: null,
  };
  private latestGamepadAxes = { throttle: 0, brake: 0, steering: 0, handbrake: false };

  constructor(
    options: {
      keyboardBindings?: KeyboardBindings;
      gamepadBindings?: GamepadBindings;
      gamepadCallbacks?: GamepadConnectionCallbacks;
    } = {},
  ) {
    this.keyboard = new KeyboardInput(options.keyboardBindings);
    this.touch = new TouchInput();
    this.gamepad = new GamepadInput(options.gamepadBindings, options.gamepadCallbacks);
  }

  public pollFrame(): void {
    const sample = this.gamepad.sampleState();
    this.latestGamepadAxes = sample.driving;
    this.lastCalibration = sample.calibration;
    for (const act of sample.justPressedActions) {
      this.pendingGamepadActions.add(act);
    }
  }

  public getConnectedGamepadInfo(): ConnectedGamepadInfo | null {
    return this.gamepad.getConnectedInfo();
  }

  public getCalibrationSample(): GamepadCalibrationSample {
    return this.lastCalibration;
  }

  public getDrivingState(): DrivingInputState {
    return mergeVehicleAxes({
      keyboard: this.keyboard.getDrivingAxes(),
      touch: this.touch.getDrivingAxes(),
      gamepad: this.latestGamepadAxes,
    });
  }

  public readVehicleInputState(): VehicleInputState {
    const driving = this.getDrivingState();
    return {
      steering: driving.steer,
      throttle: driving.throttle,
      brake: driving.brake,
      handbrake: driving.handbrake,
      cameraChange: this.consumeAction('camera'),
      reset: this.consumeAction('reset'),
      pause: this.consumeAction('pause'),
    };
  }

  public consumeAction(action: InputAction): boolean {
    const kb = this.keyboard.consumeAction(action);
    const tch =
      action !== 'start' ? this.touch.consumeAction(action) : false;

    let gp = false;
    const gpAct: GamepadOneShotAction = action === 'start' ? 'confirm' : action;
    if (this.pendingGamepadActions.has(gpAct)) {
      this.pendingGamepadActions.delete(gpAct);
      gp = true;
    }
    return kb || tch || gp;
  }

  public consumeGamepadMenuNav(): {
    confirm: boolean;
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
  } {
    const take = (a: GamepadOneShotAction) => {
      if (this.pendingGamepadActions.has(a)) {
        this.pendingGamepadActions.delete(a);
        return true;
      }
      return false;
    };
    return {
      confirm: take('confirm'),
      up: take('navUp'),
      down: take('navDown'),
      left: take('navLeft'),
      right: take('navRight'),
    };
  }

  public clearJustPressed(): void {
    this.keyboard.clearJustPressed();
    this.touch.clearJustPressed();
    this.pendingGamepadActions.clear();
  }

  public clear(): void {
    this.keyboard.clear();
    this.touch.clear();
    this.gamepad.clear();
    this.pendingGamepadActions.clear();
    this.latestGamepadAxes = { throttle: 0, brake: 0, steering: 0, handbrake: false };
  }

  public dispose(): void {
    this.keyboard.dispose();
    this.gamepad.dispose();
    this.touch.clear();
    this.pendingGamepadActions.clear();
  }
}
