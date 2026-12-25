import { expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

export interface CarInfo { name: string; car: string; original: boolean; x: number; z: number; yaw: number; vf: number; vr: number; d: number; i: number; boost: number; hits: number; drifting: boolean; boosting: boolean; progress: number; laps: number; position: number; best: number; finish: number; resets: number; out: number; damage: { front: number; rear: number; left: number; right: number }; wear: { speed: number; accel: number; grip: number; pull: number } }
export interface State {
  stage: string; screen: string | null; focus: string | null; paused: boolean; device: string; camera: string; missing: string[]; ghost: number | null;
  fx: { smoke: number; sparks: number; skid: number; streaks: number; fov: number };
  input: { throttle: number; brake: number; steer: number; drift: boolean; boost: boolean };
  race: { track: string; mode: string; phase: string; time: number; countdown: number; n: number; running: number; nextCut: number; cars: CarInfo[] } | null;
}
export interface Info { calls: number; triangles: number; geometries: number; textures: number; programs: number; level: string; audio: { state: string; sources: number; song: string | null; scene: boolean; spoken: number } }
interface Hook { getState(): State; advance(s: number): void; renderOnce(): void; info(): Info; setInput(i: object | null): void; setCar(i: object): void; setCamera(m: string): void; angle(a: number): void; realtime(): void }
declare global { interface Window { __overdrive: Hook; __pad: FakePad; __rumbles: number } }
export interface FakePad { id: string; mapping: string; connected: boolean; buttons: number[]; axes: number[] }

export const SHOTS = 'test-results/shots';
mkdirSync(SHOTS, { recursive: true });

/** Fails the test on any console error or warning, page error, failed request or off-site request. */
export function watch(page: Page, ignore: RegExp[] = []): string[] {
  const problems: string[] = [];
  const add = (s: string) => { if (!ignore.some((r) => r.test(s))) problems.push(s); };
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) add(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => add(`pageerror: ${e.message}`));
  page.on('request', (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.hostname !== 'localhost') add(`offsite: ${r.url()}`); });
  return problems;
}

export async function open(page: Page, query = ''): Promise<void> {
  await page.goto(`/?test=1&seed=3&${query}`);
  await page.waitForFunction(() => window.__overdrive && window.__overdrive.getState().stage !== 'boot', null, { timeout: 90_000 });
}
export const state = (page: Page) => page.evaluate(() => window.__overdrive.getState());
export const info = (page: Page) => page.evaluate(() => window.__overdrive.info());
export const advance = (page: Page, s: number) => page.evaluate((t) => window.__overdrive.advance(t), s);
export const me = async (page: Page) => (await state(page)).race!.cars[0]!;
export async function shot(page: Page, name: string): Promise<void> {
  await page.evaluate(() => { if (window.__overdrive.getState().stage === 'race') window.__overdrive.renderOnce(); });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}
export async function onScreen(page: Page, name: string): Promise<void> {
  await expect.poll(async () => (await state(page)).screen).toBe(name);
  await oneFocus(page);
}
/** Exactly one visible element carries the focus style, and it is the DOM focus too. */
export async function oneFocus(page: Page): Promise<void> {
  expect(await page.locator('.focused:visible').count()).toBe(1);
  expect(await page.evaluate(() => document.activeElement?.classList.contains('focused'))).toBe(true);
}

export async function installPad(page: Page, id = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', mapping = 'standard'): Promise<void> {
  await page.addInitScript(({ id, mapping }) => {
    window.__pad = { id, mapping, connected: false, buttons: Array(17).fill(0), axes: [0, 0, 0, 0] };
    window.__rumbles = 0;
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => {
      const p = window.__pad;
      // A fresh snapshot every call, as Chrome does.
      return [p.connected ? { ...p, index: 0, timestamp: performance.now(), axes: [...p.axes], buttons: p.buttons.map((v) => ({ value: v, pressed: v > 0.5, touched: v > 0 })),
        vibrationActuator: { playEffect: () => { window.__rumbles++; return Promise.resolve('complete'); } } } : null, null, null, null];
    } });
  }, { id, mapping });
}
/** Holds a button for a few real frames, then releases it for a few. */
export async function press(page: Page, button: number): Promise<void> {
  await page.evaluate(async (b) => {
    const frames = async (n: number) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
    window.__pad.connected = true;
    window.__pad.buttons[b] = 1;
    // Short, so that slow frames do not turn a press into a held, repeating one.
    await frames(2);
    window.__pad.buttons[b] = 0;
    await frames(4);
  }, button);
}

/**
 * Drives with real device input: a pure-pursuit driver decides, `apply` presses keys or moves the
 * mocked stick, and the sim runs in short slices so every decision goes through the input layer.
 */
export async function driveLaps(page: Page, laps: number, apply: 'keyboard' | 'pad', limit = 260): Promise<void> {
  await page.evaluate(({ laps, apply, limit }) => {
    const o = window.__overdrive, held = new Set<string>();
    const set = (code: string, down: boolean) => {
      if (down === held.has(code)) return;
      if (down) held.add(code); else held.delete(code);
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
    };
    const track = (window as unknown as { __track: { x: number; z: number; tx: number; tz: number; k: number }[] }).__track;
    for (let t = 0; t < limit; t += 0.05) {
      const s = o.getState(), c = s.race!.cars[0]!;
      if (c.laps >= laps) break;
      const n = track.length, look = 9 + c.vf * 0.38, p = track[(c.i + Math.round(look / 2)) % n]!;
      let e = Math.atan2(p.x - c.x, p.z - c.z) - c.yaw;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      let k = 0;
      for (let q = 0; q < 70; q++) k = Math.max(k, Math.abs(track[(c.i + q) % n]!.k) * (1 - q / 110));
      const vmax = Math.sqrt(17 / Math.max(k, 1e-4)), want = (-2 * c.vf * Math.sin(e)) / look, yaw = Math.min(c.vf / 9, 28 / Math.max(c.vf, 1)) || 1;
      const steer = Math.max(-1, Math.min(1, want / yaw)), go = c.vf < vmax, stop = c.vf > vmax + 4;
      if (apply === 'keyboard') {
        set('ArrowUp', go);
        set('ArrowDown', stop);
        set('ArrowRight', steer > 0.16);
        set('ArrowLeft', steer < -0.16);
      } else {
        const m = Math.abs(steer) < 0.01 ? 0 : Math.sign(steer) * (0.12 + 0.88 * Math.abs(steer) ** (1 / 1.6));
        window.__pad.axes[0] = m;
        window.__pad.buttons[7] = go ? 1 : 0;
        window.__pad.buttons[6] = stop ? 1 : 0;
      }
      o.advance(0.05);
    }
    [...held].forEach((k) => set(k, false));
    if (apply === 'pad') { window.__pad.axes[0] = 0; window.__pad.buttons.fill(0); }
  }, { laps, apply, limit });
}

/** Shares the real spline with the in-page driver. */
export async function giveTrack(page: Page, id: string): Promise<void> {
  const { buildTrack } = await import('../../src/sim/track');
  const { trackById } = await import('../../src/data/tracks');
  const s = buildTrack(trackById(id).points).samples.map(({ x, z, tx, tz, k }) => ({ x, z, tx, tz, k }));
  await page.evaluate((v) => { (window as unknown as { __track: unknown }).__track = v; }, s);
}
