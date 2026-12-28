import { ControlInput } from './types';

export class VehicleController {
  private heldKeys = new Set<string>();
  public touchInput: ControlInput = {
    throttle: 0,
    brake: 0,
    reverse: 0,
    steer: 0,
    handbrake: false,
    nitro: false,
  };
  public leftIndicator = false;
  public rightIndicator = false;
  public headlightsOn = true;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onCameraCycle: () => void;
  private onPauseToggle: () => void;

  constructor(onCameraCycle: () => void, onPauseToggle: () => void) {
    this.onCameraCycle = onCameraCycle;
    this.onPauseToggle = onPauseToggle;

    this.onKeyDownBound = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!this.heldKeys.has(code)) {
        if (code === 'KeyC') this.onCameraCycle();
        if (code === 'Escape' || code === 'KeyP') this.onPauseToggle();
        if (code === 'KeyL') this.headlightsOn = !this.headlightsOn;
        if (code === 'KeyQ') {
          this.leftIndicator = !this.leftIndicator;
          if (this.leftIndicator) this.rightIndicator = false;
        }
        if (code === 'KeyE') {
          this.rightIndicator = !this.rightIndicator;
          if (this.rightIndicator) this.leftIndicator = false;
        }
      }
      this.heldKeys.add(code);
    };

    this.onKeyUpBound = (e: KeyboardEvent) => {
      this.heldKeys.delete(e.code);
    };

    this.onBlurBound = () => {
      this.heldKeys.clear();
      this.resetTouch();
    };

    window.addEventListener('keydown', this.onKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  public resetTouch(): void {
    this.touchInput.throttle = 0;
    this.touchInput.brake = 0;
    this.touchInput.reverse = 0;
    this.touchInput.steer = 0;
    this.touchInput.handbrake = false;
    this.touchInput.nitro = false;
  }

  public sample(): ControlInput {
    const k = this.heldKeys;
    const kbThrottle = k.has('KeyW') || k.has('ArrowUp') ? 1 : 0;
    const kbBrake = k.has('KeyS') || k.has('ArrowDown') ? 1 : 0;
    const kbLeft = k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0;
    const kbRight = k.has('KeyD') || k.has('ArrowRight') ? 1 : 0;
    const kbSteer = kbRight - kbLeft;
    const kbHandbrake = k.has('Space');
    const kbNitro = k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyN');

    return {
      throttle: Math.max(kbThrottle, this.touchInput.throttle),
      brake: Math.max(kbBrake, this.touchInput.brake),
      reverse: this.touchInput.reverse,
      steer: Math.abs(this.touchInput.steer) > 0.02 ? this.touchInput.steer : kbSteer,
      handbrake: kbHandbrake || this.touchInput.handbrake,
      nitro: kbNitro || this.touchInput.nitro,
      leftIndicator: this.leftIndicator,
      rightIndicator: this.rightIndicator,
    };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
  }
}
