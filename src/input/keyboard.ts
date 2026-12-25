import type { MenuAction, RaceButton } from './types';

const HELD = {
  throttle: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  drift: ['Space'], boost: ['ShiftLeft', 'ShiftRight'], lookBack: ['KeyC'],
};
const MENU: Record<string, MenuAction> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  Enter: 'confirm', NumpadEnter: 'confirm', Space: 'confirm', Escape: 'back', Backspace: 'back',
};
const RACE: Record<string, RaceButton> = { KeyV: 'camera', KeyR: 'reset', Escape: 'pause' };

const STEER_IN = 5, STEER_OUT = 8;

export class Keyboard {
  private readonly down = new Set<string>();
  /** Keys held when a menu closed. Ignored until released. */
  private readonly muted = new Set<string>();
  private readonly menuQueue: MenuAction[] = [];
  private readonly raceQueue: RaceButton[] = [];
  private steer = 0;
  onUse: () => void = () => {};

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in MENU || e.code in RACE || Object.values(HELD).some((k) => k.includes(e.code))) e.preventDefault();
      this.onUse();
      const menu = MENU[e.code];
      // Directions repeat with the system key repeat. Confirm and back never do.
      if (menu && (!e.repeat || !['confirm', 'back'].includes(menu))) this.menuQueue.push(menu);
      if (e.repeat) return;
      this.down.add(e.code);
      if (RACE[e.code]) this.raceQueue.push(RACE[e.code]!);
    });
    target.addEventListener('keyup', (e) => {
      // Firefox activates buttons on Space keyup, which would confirm twice.
      if (e.code === 'Space') e.preventDefault();
      this.down.delete(e.code);
      this.muted.delete(e.code);
    });
    target.addEventListener('blur', () => this.clear());
  }

  held(name: keyof typeof HELD): boolean {
    return HELD[name].some((k) => this.down.has(k) && !this.muted.has(k));
  }

  get active(): boolean {
    return this.down.size > 0;
  }

  /** Ramps toward the target so taps make small corrections. */
  steering(dt: number): number {
    const want = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    const returning = want === 0 || Math.sign(want) !== Math.sign(this.steer || want);
    const step = (returning ? STEER_OUT : STEER_IN) * dt;
    this.steer += Math.max(-step, Math.min(step, want - this.steer));
    return this.steer;
  }

  takeMenu(): MenuAction[] {
    return this.menuQueue.splice(0);
  }
  takeRace(): RaceButton[] {
    return this.raceQueue.splice(0);
  }

  /** Everything currently held must be released before it counts again. */
  mute(): void {
    this.down.forEach((k) => this.muted.add(k));
    this.menuQueue.length = this.raceQueue.length = 0;
    this.steer = 0;
  }

  /** Lets held driving keys carry on into the race. */
  keepDriving(): void {
    for (const a of ['throttle', 'brake', 'left', 'right'] as const) HELD[a].forEach((k) => this.muted.delete(k));
  }

  clear(): void {
    this.down.clear();
    this.muted.clear();
    this.steer = 0;
  }
}
