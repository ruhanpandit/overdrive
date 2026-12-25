import { dpadSteers, spareDrift, type DeviceKind, type MenuAction, type PadAction, type PadBinding, type PadMapping, type RaceButton } from './types';

const btn = (index: number): PadBinding => ({ type: 'button', index });
const axis = (index: number, dir: 1 | -1): PadBinding => ({ type: 'axis', index, dir });

export const STANDARD: PadMapping = {
  accelerate: btn(7), brake: btn(6), steerLeft: axis(0, -1), steerRight: axis(0, 1), drift: btn(0), boost: btn(2),
  lookBack: btn(1), camera: btn(3), reset: btn(8), pause: btn(9),
};

const DEADZONE = 0.12, TRIGGER_DEADZONE = 0.04, CURVE = 1.6;
const REPEAT_FIRST = 0.4, REPEAT_NEXT = 0.12;

export function padKind(id: string): DeviceKind {
  if (/054c|dualsense|dualshock|playstation/i.test(id)) return 'playstation';
  if (/045e|xbox|xinput/i.test(id)) return 'xbox';
  return 'generic';
}

/** Deadzone rescaled to 0..1, then a response curve for fine control near the centre. */
export function shapeStick(x: number): number {
  const m = Math.abs(x);
  return m <= DEADZONE ? 0 : Math.sign(x) * Math.min(1, (m - DEADZONE) / (1 - DEADZONE)) ** CURVE;
}
export function shapeTrigger(v: number): number {
  return v <= TRIGGER_DEADZONE ? 0 : Math.min(1, (v - TRIGGER_DEADZONE) / (1 - TRIGGER_DEADZONE));
}

export interface PadState { throttle: number; brake: number; steer: number; drift: boolean; boost: boolean; lookBack: boolean }

export class Gamepads {
  /** Whether the browser knows this controller's layout. */
  standard = true;
  /** Index of the controller in use, or -1. */
  index = -1;
  id = '';
  readonly state: PadState = { throttle: 0, brake: 0, steer: 0, drift: false, boost: false, lookBack: false };
  mappings: Record<string, PadMapping> = {};
  onUse: (kind: DeviceKind) => void = () => {};
  onLost: () => void = () => {};
  /** A controller without the standard layout and without a saved mapping. */
  onUnmapped: (id: string) => void = () => {};

  private prev: boolean[] = [];
  /** Buttons down on every pad at the last poll, by pad index. */
  private readonly lastDown = new Map<number, boolean[]>();
  private readonly muted = new Set<number>();
  private readonly menuQueue: MenuAction[] = [];
  private readonly raceQueue: RaceButton[] = [];
  private repeatDir: MenuAction | null = null;
  private repeatIn = 0;
  private axesMuted = false;
  private rest: number[] = [];
  private readonly asked = new Set<string>();
  private capture: ((b: PadBinding) => void) | null = null;
  /** False until everything held when capture began has been let go. */
  private captureReady = false;

  /** Reads every controller. Chrome returns snapshots, so nothing is cached between frames. */
  poll(dt: number): void {
    let pads: (Gamepad | null)[] = [];
    try {
      pads = [...(navigator.getGamepads?.() ?? [])];
    } catch { /* blocked by permissions policy */ }

    const isDown = (p: Gamepad) => p.buttons.map((b) => b.pressed || b.value > 0.5);
    // Some tools show one controller twice, so the current pad keeps control while it is in use,
    // and another takes over only on a fresh press.
    const busy = pads.some((p) => p?.connected && p.index === this.index && isDown(p).some(Boolean));
    for (const p of pads) {
      if (!p?.connected || p.index === this.index || busy) continue;
      const before = this.lastDown.get(p.index);
      if (isDown(p).some((d, i) => d && !before?.[i]) || (this.index < 0 && p.axes.slice(0, 2).some((a) => Math.abs(a) > 0.6))) { this.adopt(p); break; }
    }
    this.lastDown.clear();
    for (const p of pads) if (p?.connected) this.lastDown.set(p.index, isDown(p));
    const pad = pads.find((p) => p?.connected && p.index === this.index);
    if (!pad) {
      if (this.index >= 0) {
        this.index = -1;
        this.neutral();
        this.onLost();
      }
      return;
    }
    if (pad.id !== this.id) this.adopt(pad);
    this.read(pad, dt);
  }

  private adopt(p: Gamepad): void {
    this.index = p.index;
    this.id = p.id;
    this.prev = p.buttons.map(() => false);
    this.rest = [...p.axes];
    this.repeatDir = null;
    this.onUse(padKind(p.id));
    if (p.mapping !== 'standard' && !this.mappings[p.id] && !this.asked.has(p.id)) {
      this.asked.add(p.id);
      this.onUnmapped(p.id);
    }
  }

  private read(p: Gamepad, dt: number): void {
    const map = this.mappings[p.id] ?? STANDARD, standard = p.mapping === 'standard';
    this.standard = standard;
    const raw = (b: PadBinding): number => {
      if (b.type === 'axis') return Math.max(0, (p.axes[b.index] ?? 0) * (b.dir ?? 1));
      return this.muted.has(b.index) ? 0 : (p.buttons[b.index]?.value ?? 0);
    };
    const pressed = p.buttons.map((b) => b.pressed || b.value > 0.5);
    pressed.forEach((d, i) => { if (!d && (p.buttons[i]!.value ?? 0) < 0.1) this.muted.delete(i); });
    const edge = (i: number) => pressed[i] && !this.prev[i] && !this.muted.has(i);

    if (this.capture) {
      const b = pressed.findIndex((d, i) => d && !this.prev[i]);
      const a = p.axes.findIndex((v, i) => Math.abs(v - (this.rest[i] ?? 0)) > 0.6);
      const found: PadBinding | null = b >= 0 ? btn(b) : a >= 0 ? axis(a, p.axes[a]! > (this.rest[a] ?? 0) ? 1 : -1) : null;
      if (!pressed.some(Boolean) && a < 0) this.captureReady = true;
      else if (found && this.captureReady) {
        const done = this.capture;
        this.capture = null;
        this.mute();
        done(found);
      }
      this.prev = pressed;
      return;
    }

    const held = (i: number) => !!pressed[i] && !this.muted.has(i);
    const s = this.state;
    s.throttle = shapeTrigger(raw(map.accelerate));
    s.brake = shapeTrigger(raw(map.brake));
    s.steer = shapeStick(raw(map.steerRight) - raw(map.steerLeft));
    const dpad = standard && dpadSteers(map) ? (held(15) ? 1 : 0) - (held(14) ? 1 : 0) : 0;
    if (dpad) s.steer = dpad;
    // The standard layout has two drift buttons: A/Cross and RB/R1.
    s.drift = raw(map.drift) > 0.5 || (standard && spareDrift(map) && held(5));
    s.boost = raw(map.boost) > 0.5;
    s.lookBack = raw(map.lookBack) > 0.5;
    if (Math.abs(s.steer) > 0.2 || s.throttle > 0.2 || pressed.some(Boolean)) this.onUse(padKind(p.id));

    for (const a of ['camera', 'reset', 'pause'] as RaceButton[]) if (map[a].type === 'button' && edge(map[a].index)) this.raceQueue.push(a);

    // Menus always use the face buttons, so an unmapped pad can still reach the remap screen.
    if (edge(0)) this.menuQueue.push('confirm');
    if (edge(1)) this.menuQueue.push('back');
    if (edge(9)) this.menuQueue.push('confirm');
    const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
    if (Math.abs(x) < 0.4 && Math.abs(y) < 0.4) this.axesMuted = false;
    let dir: MenuAction | null = held(12) ? 'up' : held(13) ? 'down' : held(14) ? 'left' : held(15) ? 'right' : null;
    if (!dir && !this.axesMuted && Math.max(Math.abs(x), Math.abs(y)) > 0.55) dir = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
    if (dir !== this.repeatDir) {
      this.repeatDir = dir;
      this.repeatIn = REPEAT_FIRST;
      if (dir) this.menuQueue.push(dir);
    } else if (dir) {
      this.repeatIn -= dt;
      if (this.repeatIn <= 0) { this.menuQueue.push(dir); this.repeatIn = REPEAT_NEXT; }
    }
    this.prev = pressed;
  }

  takeMenu(): MenuAction[] {
    return this.menuQueue.splice(0);
  }
  takeRace(): RaceButton[] {
    return this.raceQueue.splice(0);
  }

  /** Buttons held now are ignored until released. */
  mute(): void {
    this.prev.forEach((d, i) => { if (d) this.muted.add(i); });
    this.axesMuted = true;
    this.menuQueue.length = this.raceQueue.length = 0;
    this.neutral();
  }

  /** Lets held driving controls carry on into the race. Buttons that menus use stay muted. */
  keepDriving(): void {
    const map = this.mappingFor(this.id);
    for (const a of ['accelerate', 'brake', 'steerLeft', 'steerRight'] as PadAction[]) {
      const b = map[a];
      if (b.type === 'button' && ![0, 1, 9].includes(b.index)) this.muted.delete(b.index);
    }
    this.muted.delete(14);
    this.muted.delete(15);
  }

  private neutral(): void {
    Object.assign(this.state, { throttle: 0, brake: 0, steer: 0, drift: false, boost: false, lookBack: false });
  }

  /** Calls back with the next button or axis the player moves. */
  captureNext(done: ((b: PadBinding) => void) | null): void {
    this.capture = done;
    this.captureReady = false;
  }

  mappingFor(id: string): PadMapping {
    return structuredClone(this.mappings[id] ?? STANDARD);
  }

  rumble(strong: number, weak: number, ms: number): void {
    if (this.index < 0) return;
    try {
      const pad = navigator.getGamepads()[this.index] as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } }) | null;
      void pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch(() => {});
    } catch { /* unsupported */ }
  }

  static readonly actions: PadAction[] = Object.keys(STANDARD) as PadAction[];
}
