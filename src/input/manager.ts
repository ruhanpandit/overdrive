import { idleInput, type CarInput } from '../sim/car';
import { Gamepads } from './gamepad';
import { Keyboard } from './keyboard';
import type { DeviceKind, MenuAction, RaceButton } from './types';

/** Merges every device. The player can switch mid-race without touching a setting. */
export class InputManager {
  readonly pads = new Gamepads();
  readonly keys: Keyboard;
  kind: DeviceKind = 'keyboard';
  lookBack = false;
  onKind: (k: DeviceKind) => void = () => {};
  /** Fired once per real press on any device. Used to unlock audio. */
  onActivity: () => void = () => {};
  private readonly out = idleInput();

  constructor(target: Window) {
    this.keys = new Keyboard(target);
    this.keys.onUse = () => this.use('keyboard');
    this.pads.onUse = (k) => this.use(k);
    target.addEventListener('pointerdown', () => this.onActivity());
  }

  private use(k: DeviceKind): void {
    this.onActivity();
    if (k === this.kind) return;
    this.kind = k;
    this.onKind(k);
  }

  poll(dt: number): CarInput {
    this.pads.poll(dt);
    const p = this.pads.state, k = this.keys, o = this.out, steer = k.steering(dt);
    o.throttle = Math.max(p.throttle, k.held('accelerate') ? 1 : 0);
    o.brake = Math.max(p.brake, k.held('brake') ? 1 : 0);
    o.steer = Math.abs(p.steer) > Math.abs(steer) ? p.steer : steer;
    o.drift = p.drift || k.held('drift');
    o.boost = p.boost || k.held('boost');
    this.lookBack = p.lookBack || k.held('lookBack');
    return o;
  }

  menu(): MenuAction[] {
    return [...this.keys.takeMenu(), ...this.pads.takeMenu()];
  }
  race(): RaceButton[] {
    return [...this.keys.takeRace(), ...this.pads.takeRace()];
  }

  /**
   * Call when switching between menu and race, so one press never does two things. Going into the
   * race, steering and pedals that are still held keep working.
   */
  mute(intoRace = false): void {
    this.keys.mute();
    this.pads.mute();
    if (intoRace) { this.keys.keepDriving(); this.pads.keepDriving(); }
  }
}
