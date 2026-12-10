export type TouchOneShotAction = 'camera' | 'reset' | 'pause';

export class TouchInput {
  private steerValue = 0;
  private throttleValue = 0;
  private brakeValue = 0;
  private handbrakeHeld = false;
  private sensitivity = 1.0;
  private readonly pendingActions = new Set<TouchOneShotAction>();

  public setSensitivity(sensitivity: number): void {
    this.sensitivity = Math.min(1.8, Math.max(0.5, sensitivity));
  }

  public setSteer(rawSteer: number): void {
    const clamped = Math.min(1, Math.max(-1, rawSteer));
    const scaled = Math.min(1, Math.max(-1, clamped * this.sensitivity));
    this.steerValue = scaled;
  }

  public setThrottle(value: number): void {
    this.throttleValue = Math.min(1, Math.max(0, value));
  }

  public setBrake(value: number): void {
    this.brakeValue = Math.min(1, Math.max(0, value));
  }

  public setHandbrake(held: boolean): void {
    this.handbrakeHeld = held;
  }

  public triggerAction(action: TouchOneShotAction): void {
    this.pendingActions.add(action);
  }

  public getDrivingAxes(): {
    throttle: number;
    brake: number;
    steering: number;
    handbrake: boolean;
  } {
    return {
      throttle: this.throttleValue,
      brake: this.brakeValue,
      steering: this.steerValue,
      handbrake: this.handbrakeHeld,
    };
  }

  public consumeAction(action: TouchOneShotAction): boolean {
    if (this.pendingActions.has(action)) {
      this.pendingActions.delete(action);
      return true;
    }
    return false;
  }

  public clearJustPressed(): void {
    this.pendingActions.clear();
  }

  public clear(): void {
    this.steerValue = 0;
    this.throttleValue = 0;
    this.brakeValue = 0;
    this.handbrakeHeld = false;
    this.pendingActions.clear();
  }
}
