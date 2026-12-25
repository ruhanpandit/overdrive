import { KEY_ACTIONS, standardKeys, type KeyAction, type KeyMap } from './keys';
import type { MenuAction, RaceButton } from './types';

/** Menus never change, so no choice of driving keys can lock a player out of them. */
const MENU: Record<string, MenuAction> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  Enter: 'confirm', NumpadEnter: 'confirm', Space: 'confirm', Escape: 'back', Backspace: 'back',
};
const PRESSED: RaceButton[] = ['camera', 'reset', 'pause'];

const STEER_IN = 5, STEER_OUT = 8;

export class Keyboard {
  map: KeyMap = standardKeys();
  private readonly down = new Set<string>();
  /** Keys held when a menu closed. Ignored until released. */
  private readonly muted = new Set<string>();
  private readonly menuQueue: MenuAction[] = [];
  private readonly raceQueue: RaceButton[] = [];
  private steer = 0;
  private capture: ((code: string | null) => void) | null = null;
  onUse: () => void = () => {};
  /** Called inside the key event, because browsers only allow full screen there. */
  onFullscreen: () => void = () => {};

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (this.capture) {
        e.preventDefault();
        if (!e.repeat) this.capture(e.code === 'Escape' ? null : e.code);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in MENU || KEY_ACTIONS.some((a) => this.map[a].includes(e.code))) e.preventDefault();
      // Still held from choosing a key: not a press.
      if (e.repeat && !this.down.has(e.code)) return;
      this.onUse();
      const menu = MENU[e.code];
      // Directions repeat with the system key repeat. Confirm and back never do.
      if (menu && (!e.repeat || !['confirm', 'back'].includes(menu))) this.menuQueue.push(menu);
      if (e.repeat) return;
      this.down.add(e.code);
      for (const b of PRESSED) if (this.map[b].includes(e.code) || (b === 'pause' && e.code === 'Escape')) this.raceQueue.push(b);
      if (this.map.fullscreen.includes(e.code)) this.onFullscreen();
    });
    target.addEventListener('keyup', (e) => {
      // Firefox activates buttons on Space keyup, which would confirm twice.
      if (e.code === 'Space') e.preventDefault();
      this.down.delete(e.code);
      this.muted.delete(e.code);
    });
    target.addEventListener('blur', () => this.clear());
  }

  held(name: KeyAction): boolean {
    return this.map[name].some((k) => this.down.has(k) && !this.muted.has(k));
  }

  get active(): boolean {
    return this.down.size > 0;
  }

  /** Sends every key to `heard` instead of the game, with null for Escape. Pass null to stop. */
  listen(heard: ((code: string | null) => void) | null): void {
    this.capture = heard;
    if (heard) this.mute();
  }

  /** Ramps toward the target so taps make small corrections. */
  steering(dt: number): number {
    const want = (this.held('steerRight') ? 1 : 0) - (this.held('steerLeft') ? 1 : 0);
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

  /** Lets held driving keys carry on into the race, except those that also press buttons in menus. */
  keepDriving(): void {
    for (const a of ['accelerate', 'brake', 'steerLeft', 'steerRight'] as const) this.map[a].forEach((k) => { if (!['confirm', 'back'].includes(MENU[k] ?? '')) this.muted.delete(k); });
  }

  clear(): void {
    this.down.clear();
    this.muted.clear();
    this.steer = 0;
  }
}
