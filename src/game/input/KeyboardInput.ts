import { DEFAULT_KEYBOARD_BINDINGS } from './InputBindings';
import type { KeyboardBindings } from './InputProfile';

export type KeyboardAction = 'pause' | 'reset' | 'camera' | 'start';

export class KeyboardInput {
  private readonly keysHeld = new Set<string>();
  private readonly justPressed = new Set<string>();
  private bindings: KeyboardBindings;
  private captureSuspended = false;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onVisibilityBound: () => void;

  constructor(initialBindings: KeyboardBindings = DEFAULT_KEYBOARD_BINDINGS) {
    this.bindings = { ...initialBindings };
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.clear.bind(this);
    this.onVisibilityBound = () => {
      if (document.hidden) {
        this.clear();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKeyDownBound);
      window.addEventListener('keyup', this.onKeyUpBound);
      window.addEventListener('blur', this.onBlurBound);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityBound);
    }
  }

  public setBindings(bindings: KeyboardBindings): void {
    this.bindings = { ...bindings };
  }

  public setCaptureSuspended(suspended: boolean): void {
    this.captureSuspended = suspended;
    if (suspended) {
      this.clear();
    }
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.captureSuspended) return;

    const code = event.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === this.bindings.handbrake
    ) {
      const target = event.target as HTMLElement | null;
      const isFormControl =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (!isFormControl) {
        event.preventDefault();
      }
    }

    if (!event.repeat && !this.keysHeld.has(code)) {
      this.justPressed.add(code);
    }
    this.keysHeld.add(code);
  }

  private handleKeyUp(event: KeyboardEvent): void {
    this.keysHeld.delete(event.code);
  }

  public getDrivingAxes(): {
    throttle: number;
    brake: number;
    steering: number;
    handbrake: boolean;
  } {
    const up = this.keysHeld.has(this.bindings.throttle) || this.keysHeld.has('ArrowUp');
    const down = this.keysHeld.has(this.bindings.brake) || this.keysHeld.has('ArrowDown');
    const left = this.keysHeld.has(this.bindings.steerLeft) || this.keysHeld.has('ArrowLeft');
    const right = this.keysHeld.has(this.bindings.steerRight) || this.keysHeld.has('ArrowRight');
    const handbrake = this.keysHeld.has(this.bindings.handbrake);

    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steering: (right ? 1 : 0) - (left ? 1 : 0),
      handbrake,
    };
  }

  public consumeAction(action: KeyboardAction): boolean {
    let codes: string[];
    switch (action) {
      case 'pause':
        codes = [this.bindings.pause, 'KeyP'];
        break;
      case 'reset':
        codes = [this.bindings.reset];
        break;
      case 'camera':
        codes = [this.bindings.camera];
        break;
      case 'start':
        codes = ['Enter', 'Space'];
        break;
    }

    let triggered = false;
    for (const code of codes) {
      if (this.justPressed.has(code)) {
        this.justPressed.delete(code);
        triggered = true;
      }
    }
    return triggered;
  }

  public clearJustPressed(): void {
    this.justPressed.clear();
  }

  public clear(): void {
    this.keysHeld.clear();
    this.justPressed.clear();
  }

  public dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKeyDownBound);
      window.removeEventListener('keyup', this.onKeyUpBound);
      window.removeEventListener('blur', this.onBlurBound);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityBound);
    }
    this.clear();
  }
}
