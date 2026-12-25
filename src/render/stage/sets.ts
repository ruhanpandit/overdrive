import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Place } from '../../data/film/lang';
import { createRng } from '../../sim/rng';
import { PALETTE } from '../palette';
import { at, Builder, type Finish, type SurfaceMaterial } from '../surface';
import { Pictures } from './screens';
import { sign } from './sign';
import { smallRoom } from './smallRooms';

export type Room = Exclude<Place, 'road'>;
/** Rooms float far above the track, where nothing else is. */
export const HIGH = 400;
/** Half the width, then the back and the front of each room, and its height. Cameras stay inside, or look in from where a wall was. */
export interface RoomSize { x: number; back: number; front: number; tall: number }
interface Wall { on: Group; /** Which way the wall faces, and where it stands. */ nx: number; nz: number; d: number }
export interface StageSet { root: Group; size: RoomSize; walls: Wall[]; screens?: Pictures; clock?: (n: number | null, flash: boolean) => void; tick?: (t: number) => void }

export const PEGS = { x: 3.4, y: 1.5, z: [-2.45, -1.9, -1.35, -0.8, -0.25] } as const;
const STEEL: Finish = { color: 0x8b879c, metal: 0.5, rough: 0.4 }, WOOD: Finish = { color: 0x9a6c40, rough: 0.85 }, DARK: Finish = { color: 0x15131c, rough: 0.6 };
const neon = (color: number, glow = 2.2): Finish => ({ color, glow });

/** Collects one set: things that always show, and things that belong to a wall. */
class Shop {
  readonly root = new Group();
  readonly walls: Wall[] = [];
  private readonly parts = new Map<Object3D, Builder>();
  readonly sides: Record<'back' | 'front' | 'left' | 'right' | 'top', Group>;
  constructor(readonly size: RoomSize, private readonly surface: SurfaceMaterial) {
    const g = () => { const x = new Group(); this.root.add(x); return x; };
    this.sides = { back: g(), front: g(), left: g(), right: g(), top: g() };
    this.walls.push({ on: this.sides.back, nx: 0, nz: 1, d: size.back }, { on: this.sides.front, nx: 0, nz: -1, d: -size.front }, { on: this.sides.left, nx: 1, nz: 0, d: -size.x }, { on: this.sides.right, nx: -1, nz: 0, d: -size.x });
  }
  on(where: Object3D = this.root): Builder { let b = this.parts.get(where); if (!b) this.parts.set(where, (b = new Builder(true))); return b; }
  text(t: string, w: number, h: number, x: number, y: number, z: number, o: { color?: string; back?: string | null; glow?: number; ry?: number; hand?: boolean; on?: Object3D } = {}): Mesh {
    const m = sign(t, w, h, o.color ?? '#ffffff', o.back ?? null, o.glow ?? 1, o.hand);
    m.position.set(x, y, z); m.rotation.y = o.ry ?? 0;
    (o.on ?? this.root).add(m);
    return m;
  }
  shell(wall: Finish, floor: Finish, door?: { from: number; to: number; tall: number }): void {
    const { x, back, front, tall } = this.size, mid = (back + front) / 2, long = front - back;
    this.on().box(x * 2, 0.2, long, floor, at(0, -0.1, mid));
    this.on(this.sides.top).box(x * 2, 0.15, long, wall, at(0, tall + 0.075, mid));
    this.on(this.sides.back).box(x * 2, tall, 0.12, wall, at(0, tall / 2, back - 0.06));
    this.on(this.sides.left).box(0.12, tall, long, wall, at(-x - 0.06, tall / 2, mid));
    this.on(this.sides.right).box(0.12, tall, long, wall, at(x + 0.06, tall / 2, mid));
    const f = this.on(this.sides.front);
    if (!door) f.box(x * 2, tall, 0.12, wall, at(0, tall / 2, front + 0.06));
    else {
      f.box(door.from + x, tall, 0.12, wall, at((door.from - x) / 2, tall / 2, front + 0.06)); f.box(x - door.to, tall, 0.12, wall, at((door.to + x) / 2, tall / 2, front + 0.06));
      f.box(door.to - door.from, tall - door.tall, 0.12, wall, at((door.from + door.to) / 2, (tall + door.tall) / 2, front + 0.06));
      for (const e of [door.from, door.to]) f.box(0.09, door.tall, 0.2, { color: 0xffb43c, rough: 0.8 }, at(e, door.tall / 2, front + 0.05));
      f.box(door.to - door.from, 0.22, 0.26, { color: 0x5b5a6c, metal: 0.4, rough: 0.5 }, at((door.from + door.to) / 2, door.tall - 0.05, front + 0.05));
    }
  }
  done(): Group {
    this.parts.forEach((b, on) => { if (b.empty) return; const m = new Mesh(b.build(), this.surface); m.receiveShadow = true; m.castShadow = on !== this.sides.top; on.add(m); });
    this.root.position.y = HIGH;
    return this.root;
  }
}

/** Bay 6, wherever it is this week. The bench, the pegs, the shelf, the intercom and the lamp always come too. */
function bay(room: Room, surface: SurfaceMaterial): StageSet {
  const cargo = room === 'cargo', s = new Shop({ x: 3.5, back: -4.2, front: 4.2, tall: cargo ? 2.9 : 3.2 }, surface), rnd = createRng(room.length * 31 + 7), { back, left, right, front, top } = s.sides;
  const [wall, floor] = ({ garage: [0x3a3632, 0x3c3a3c], potting: [0x3a6a54, 0x5a4636], tent: [0xb8a078, 0xd4dcea], cargo: [0xb4bacb, 0x6a7084] } as Record<string, [number, number]>)[room]!;
  s.shell({ color: wall, rough: 0.92 }, { color: floor, rough: room === 'garage' ? 0.7 : 0.9 }, { from: -1.75, to: 1.75, tall: 2.5 });

  // Workbench along the back wall: drawers, a vice, a tool board and the one warm lamp.
  const b = s.on(back);
  b.box(4.6, 0.07, 0.75, WOOD, at(-0.4, 0.92, -3.78)); for (const x of [-2.6, 1.8]) b.box(0.09, 0.9, 0.65, STEEL, at(x, 0.45, -3.78));
  b.box(1.2, 0.55, 0.62, { color: 0x4a4650, rough: 0.7 }, at(1.1, 0.62, -3.8)); for (const y of [0.5, 0.74]) { b.box(1.1, 0.2, 0.02, { color: 0x5b5766, rough: 0.6 }, at(1.1, y, -3.48)); b.box(0.24, 0.03, 0.03, STEEL, at(1.1, y, -3.46)); }
  b.box(4.4, 1.0, 0.04, { color: 0x4a5670, rough: 0.9 }, at(-0.4, 1.62, -4.15));
  for (let i = 0; i < 11; i++) { const x = -2.35 + i * 0.36, l = 0.2 + (i % 4) * 0.07; b.box(0.035, l, 0.025, STEEL, at(x, 1.9 - l / 2, -4.1)); b.box(0.075, 0.06, 0.03, STEEL, at(x, 1.9, -4.1)); b.cylinder(0.008, 0.008, 0.05, 5, DARK, at(x, 1.94, -4.1, 0, Math.PI / 2)); }
  for (let i = 0; i < 4; i++) b.box(0.055, 0.24, 0.05, { color: [0xc8102e, 0xffb43c, 0x19a0a8, 0xc8102e][i]!, rough: 0.6 }, at(-2.3 + i * 0.13, 1.3, -4.08));
  b.box(0.2, 0.16, 0.24, { color: 0x2f5a8a, metal: 0.3 }, at(-2.3, 1.03, -3.7)); for (let i = 0; i < 3; i++) b.cylinder(0.05, 0.05, 0.16, 8, { color: [0xffb43c, 0xc8102e, 0x4a9a4a][i]!, rough: 0.5 }, at(-1.95 + i * 0.13, 1.03, -4));
  // The lamp hangs over the bench on an arm.
  b.box(0.03, 0.03, 0.8, DARK, at(0.1, 2.42, -3.8)); b.cylinder(0.07, 0.24, 0.18, 9, { color: 0x2f7a4a, rough: 0.4 }, at(0.1, 2.3, -3.42)); b.cylinder(0.11, 0.11, 0.04, 9, neon(0xffd58a, 3.2), at(0.1, 2.2, -3.42));
  s.text('BAY 6', 1.3, 0.4, -0.4, 2.55, -4.17, { on: back, glow: 0.85, color: '#ffd9a0' });

  // Red and blue tool cabinets on the left.
  const l = s.on(left);
  for (let i = 0; i < 4; i++) { const z = -2.6 + i * 1.25, c = i % 2 ? 0x2b3f8a : 0xb01030; l.box(0.62, 1.12, 1.1, { color: c, rough: 0.45, metal: 0.2 }, at(-3.15, 0.6, z)); for (let k = 0; k < 4; k++) { l.box(0.02, 0.2, 1.0, { color: c, rough: 0.35, metal: 0.3 }, at(-2.83, 0.24 + k * 0.25, z)); l.box(0.03, 0.025, 0.5, STEEL, at(-2.81, 0.31 + k * 0.25, z)); } l.box(0.66, 0.05, 1.14, STEEL, at(-3.15, 1.18, z)); }
  if (room === 'garage') { l.box(0.5, 0.3, 0.34, { color: 0x3a3440 }, at(-3.15, 1.36, 0.1)); l.box(0.02, 0.1, 0.2, { color: 0xffb43c, glow: 0.9 }, at(-2.89, 1.4, 0.05)); l.cylinder(0.006, 0.006, 0.4, 4, STEEL, at(-3.1, 1.68, 0.22, 0, 0.3)); for (let k = 0; k < 4; k++) l.cylinder(0.33, 0.33, 0.24, 12, { color: 0x111015, rough: 0.95 }, at(-3.08, 0.13 + k * 0.245, 3.0)); }

  // Pegs, tape and the shelf on the right.
  const r = s.on(right), X = PEGS.x, five = cargo ? 5 : 4;
  r.box(0.05, 0.16, five * 0.55 + 0.1, WOOD, at(X + 0.05, PEGS.y, -2.45 + (five - 1) * 0.275));
  for (let i = 0; i < five; i++) { const broken = i === 3 && !cargo; r.box(broken ? 0.03 : 0.13, 0.035, 0.035, STEEL, at(X - (broken ? 0.0 : 0.05), PEGS.y, PEGS.z[i]!)); if (!broken) r.box(0.03, 0.07, 0.035, STEEL, at(X - 0.105, PEGS.y + 0.02, PEGS.z[i]!)); }
  for (const [t, i] of [['VEGA', 0], ['DELL', 1]] as const) s.text(t, 0.34, 0.11, X + 0.02, PEGS.y + 0.16, PEGS.z[i], { color: '#1b1824', back: '#e4d6a8', glow: 0.8, ry: -Math.PI / 2, hand: true, on: right });
  // Vega's jacket.
  r.box(0.13, 0.62, 0.32, { color: 0x2c2838, rough: 0.9 }, at(X - 0.09, PEGS.y - 0.34, PEGS.z[0])); r.box(0.135, 0.5, 0.03, neon(0x59ff3c, 0.8), at(X - 0.09, PEGS.y - 0.32, PEGS.z[0] + 0.1));
  r.box(0.26, 0.035, 2.0, WOOD, at(X - 0.05, 1.93, -1.6)); r.box(0.2, 0.18, 0.26, { color: 0xb01030 }, at(X - 0.04, 2.04, -2.35)); r.cylinder(0.06, 0.06, 0.16, 8, { color: 0x0d6e8c }, at(X - 0.04, 2.03, -2.08)); r.box(0.16, 0.1, 0.22, { color: 0xe9e0c0 }, at(X - 0.04, 2.0, -0.95));
  // The loudspeaker, which plays the show, and a tap that drips.
  r.box(0.12, 0.26, 0.2, { color: 0x6a6678, rough: 0.8 }, at(X + 0.02, 2.4, 0.55)); for (let k = 0; k < 4; k++) r.box(0.02, 0.012, 0.15, DARK, at(X - 0.05, 2.33 + k * 0.045, 0.55));
  r.box(0.34, 0.2, 0.46, { color: 0xd4d0e0, rough: 0.3 }, at(X - 0.1, 0.8, 1.9)); r.box(0.2, 0.03, 0.03, STEEL, at(X - 0.04, 1.12, 1.9)); r.box(0.03, 0.05, 0.03, STEEL, at(X - 0.13, 1.09, 1.9));
  // The grey intercom by the door, wired until somebody cuts it.
  r.box(0.09, 0.3, 0.2, { color: 0x8f8f98, rough: 0.7 }, at(X + 0.04, 1.5, 3.55)); for (let k = 0; k < 4; k++) r.box(0.02, 0.01, 0.13, DARK, at(X - 0.01, 1.53 + k * 0.025, 3.55)); r.cylinder(0.02, 0.02, 0.02, 7, { color: 0x4a4a52 }, at(X - 0.01, 1.43, 3.55, 0, 0, Math.PI / 2));

  const f = s.on(front), t = s.on(top);
  if (room === 'garage') {
    for (const x of [-2.4, 2.4]) t.box(0.1, 0.05, 5, { color: 0x4a4650 }, at(x, 3.17, 0));
    for (let i = 0; i < 6; i++) f.box(0.4, 0.35, 0.5, { color: i % 2 ? 0x5a4a3a : 0x3a4458, rough: 0.9 }, at(-3.1 + (i % 2) * 0.45, 0.18 + Math.floor(i / 2) * 0.36, 3.75));
    // Yellow bay lines and years of oil.
    for (const q of [-1, 1]) s.on().box(0.07, 0.008, 5.4, { color: 0xd89a30, rough: 0.9 }, at(q * 1.35, 0.004, 0)); for (const [x, z, w] of [[0.4, 0.8, 0.5], [-0.3, -1.3, 0.35], [1.9, 2.2, 0.3]] as const) s.on().cylinder(w, w, 0.006, 10, { color: 0x1d1b20, rough: 0.35 }, at(x, 0.005, z));
    // Outside: a wet yard at night.
    s.on().box(40, 0.1, 26, { color: 0x14131c, rough: 0.4 }, at(0, -0.08, 17.3));
    for (const [x, h] of [[-9, 5], [9.5, 7]] as const) f.box(6, h, 1, { color: 0x100e18 }, at(x, h / 2, 6));
  } else if (room === 'potting') {
    // Glazing bars over green light, trestles of seedlings, and ferns where the wrenches hang.
    for (let i = 0; i < 9; i++) { b.box(0.05, 3.2, 0.06, { color: 0xdfe8dc }, at(-3.4 + i * 0.85, 1.6, -4.17)); for (const [q, side] of [[-1, left], [1, right]] as const) s.on(side).box(0.06, 3.2, 0.05, { color: 0xdfe8dc }, at(q * 3.47, 1.6, -4.1 + i * 1.02)); t.box(0.05, 0.06, 8.3, { color: 0xdfe8dc }, at(-3.4 + i * 0.85, 3.16, 0)); }
    const fern = (q: Builder, x: number, y: number, z: number, size = 1) => { q.cylinder(0.09 * size, 0.065 * size, 0.13 * size, 7, { color: 0xa8583a, rough: 0.9 }, at(x, y + 0.065 * size, z)); for (let k = 0; k < 7; k++) q.box(0.045 * size, 0.42 * size, 0.014, { color: [0x3fae5a, 0x67d47a, 0x2b8a5c][k % 3]!, rough: 0.8, glow: 0.12 }, at(x + Math.sin(k * 0.9) * 0.1 * size, y + 0.28 * size, z + Math.cos(k * 0.9) * 0.1 * size, k * 0.9, 0.5)); };
    for (let i = 0; i < 9; i++) fern(b, -2.4 + i * 0.5, 1.42 + (i % 2) * 0.4, -4.02, 0.8);
    for (const [x, z] of [[-1.95, 0.6], [2.2, 2.6]] as const) { const q = s.on(); q.box(0.7, 0.05, 2.6, WOOD, at(x, 0.8, z)); for (const e of [-1, 1]) q.box(0.6, 0.8, 0.06, WOOD, at(x, 0.4, z + e * 1.1)); for (let i = 0; i < 14; i++) { q.cylinder(0.055, 0.04, 0.08, 6, { color: 0x8a4a30 }, at(x - 0.2 + (i % 2) * 0.36, 0.865, z - 1.1 + Math.floor(i / 2) * 0.36)); q.box(0.05, 0.12, 0.05, { color: 0x7ad47a, glow: 0.1 }, at(x - 0.2 + (i % 2) * 0.36, 0.96, z - 1.1 + Math.floor(i / 2) * 0.36, i)); } }
    for (let i = 0; i < 26; i++) { const q = i % 2 ? -1 : 1; fern(s.on(q < 0 ? left : right), q * 3.1, i % 3 ? 2.35 : 0, -3.8 + rnd() * 7.4, 1.2 + rnd()); }
  } else if (room === 'tent') {
    for (const q of [-1, 1]) { t.box(3.9, 0.04, 8.4, { color: 0xcab48c, rough: 0.95 }, at(q * 1.75, 2.75, 0, 0, 0, q * -0.4)); for (let i = 0; i < 5; i++) s.on().cylinder(0.035, 0.035, 2.4, 6, { color: 0x8a6a42 }, at(q * 3.3, 1.2, -4 + i * 2)); }
    s.on().cylinder(0.04, 0.04, 3.2, 6, { color: 0x8a6a42 }, at(0, 1.6, -3.9));
    for (let i = 0; i < 9; i++) l.box(0.62, 0.36, 0.7, { color: i % 2 ? 0x5a6a4a : 0x7a6a4a, rough: 0.9 }, at(-3.1, 1.4 + Math.floor(i / 3) * 0.37, -2.6 + (i % 3) * 0.76));
    // One orange heater, and snow trodden in at the door.
    s.on().box(0.5, 0.62, 0.3, { color: 0x3a3a44 }, at(-1.9, 0.31, -2.4, 0.5)); s.on().box(0.4, 0.42, 0.04, neon(0xff7a2c, 2.6), at(-1.83, 0.33, -2.27, 0.5));
    for (let i = 0; i < 40; i++) s.on().box(0.2 + rnd() * 0.3, 0.03, 0.2 + rnd() * 0.3, { color: 0xeef4ff, rough: 1 }, at((rnd() - 0.5) * 5, 0.01, 2 + rnd() * 2.2, rnd() * 3));
  } else {
    for (let i = 0; i < 6; i++) { for (const [q, side] of [[-1, left], [1, right]] as const) { s.on(side).box(0.08, 2.9, 0.12, { color: 0x8b93a8, metal: 0.4, rough: 0.5 }, at(q * 3.45, 1.45, -4 + i * 1.6)); s.on(side).box(0.05, 0.1, 1.4, neon(0xe8f0ff, 1.1), at(q * 3.45, 2.78, -3.2 + i * 1.4)); } t.box(7, 0.1, 0.12, { color: 0x8b93a8, metal: 0.4, rough: 0.5 }, at(0, 2.85, -4 + i * 1.6)); }
    // Everything is strapped to the walls, and the planet goes by outside.
    for (let i = 0; i < 8; i++) l.box(0.44, 0.42, 0.62, { color: [0xd8c8a0, 0x5a6a8a, 0xb01030][i % 3]!, rough: 0.8 }, at(-3.2, 1.46 + Math.floor(i / 4) * 0.46, -2.7 + (i % 4) * 0.76)); for (const y of [1.5, 1.95]) l.box(0.03, 0.05, 3.2, { color: 0xffb43c }, at(-2.96, y, -1.6));
    b.cylinder(0.62, 0.62, 0.08, 20, { color: 0x3a4056 }, at(2.55, 1.95, -4.15, 0, Math.PI / 2)); b.cylinder(0.54, 0.54, 0.1, 20, { color: 0x05060e }, at(2.55, 1.95, -4.14, 0, Math.PI / 2)); b.cylinder(0.4, 0.46, 0.11, 20, { color: 0x3a7ac8, glow: 0.55 }, at(2.45, 1.85, -4.135, 0, Math.PI / 2)); for (let i = 0; i < 4; i++) b.box(0.3, 0.02, 0.02, { color: 0xeaf4ff, glow: 0.7 }, at(2.4 + rnd() * 0.2, 1.7 + i * 0.12, -4.08));
    s.on().box(12, 0.05, 6, { color: 0x4a5064, metal: 0.3, rough: 0.6 }, at(0, -0.05, 7.2)); f.box(3.4, 2.5, 0.08, { color: 0x8b93a8, metal: 0.4, rough: 0.5 }, at(0, 1.25, 4.3)); f.box(0.5, 0.06, 0.1, neon(0xffb43c, 1.5), at(0, 2.3, 4.22));
  }
  return { root: s.done(), size: s.size, walls: s.walls };
}

function studio(late: boolean, surface: SurfaceMaterial): StageSet {
  const s = new Shop({ x: 6, back: -5, front: 7, tall: 5 }, surface), rnd = createRng(217), b = s.on(s.sides.back), k = late ? 0.05 : 1, lit = (c: number, g = 2.2): Finish => (late ? { color: c, rough: 0.6, glow: 0 } : { color: c, glow: g * k });
  s.shell({ color: late ? 0x2a2734 : 0x1a1430, rough: 0.9 }, { color: late ? 0x3a3644 : 0x1d1636, rough: late ? 0.7 : 0.3 });
  // A curved purple desk with magenta along its edge, and a name on a red panel.
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.155, x = Math.sin(a) * 2.6, z = 0.32 - (1 - Math.cos(a)) * 2.6, q = s.on();
    q.box(0.44, 0.08, 0.72, { color: 0x6a5c9a, rough: 0.35 }, at(x, 0.98, z, a)); q.box(0.42, 0.9, 0.5, { color: 0x3a2868, rough: 0.35 }, at(x, 0.48, z, a));
    q.box(0.44, 0.035, 0.74, lit(PALETTE.magenta, 1.7), at(x, 0.925, z, a)); q.box(0.42, 0.04, 0.52, lit(PALETTE.magenta, 2), at(x, 0.05, z, a));
  }
  s.on().box(1.46, 0.5, 0.05, { color: 0xc8102e, rough: 0.5, glow: late ? 0 : 0.25 }, at(0, 0.56, 0.6)); s.text('JUNO', 1.36, 0.44, 0, 0.56, 0.635, { back: '#c8102e', glow: late ? 0.45 : 0.95 });
  // The skyline: painted boards with bulbs in, which only shows when the show lights are off.
  for (let i = 0; i < 24; i++) {
    const x = -5.6 + i * 0.49, h = 0.9 + rnd() * 2, z = -4.1 - rnd() * 0.4;
    b.box(0.44, h, 0.06, { color: late ? (i % 3 ? 0x5a4a8a : 0x7a3a6a) : i % 3 ? 0x2b2168 : 0x4a1c6a, glow: late ? 0 : 0.5, rough: 0.95 }, at(x, h / 2, z));
    if (late) { b.box(0.05, h * 0.8, 0.04, WOOD, at(x + 0.12, h * 0.4, z - 0.06)); }
    for (let q = 0; q < h * 3.4; q++) for (const e of [-0.11, 0.06]) if (rnd() < 0.6) b.box(0.075, 0.09, 0.03, rnd() < (late ? 0.25 : 1) ? lit(rnd() < 0.5 ? PALETTE.windowPink : PALETTE.windowBlue, 1.1) : { color: 0x1a1524 }, at(x + e, 0.25 + q * 0.28, z + 0.045));
  }
  b.box(12, 0.06, 0.06, lit(PALETTE.magenta), at(0, 0.1, -3.7)); b.box(12, 0.06, 0.06, lit(PALETTE.magenta, 1.4), at(0, 4.5, -4.6));
  s.text('OVERDRIVE LIVE', 2.7, 0.5, 2.9, 3.45, -4.3, { glow: late ? 0.22 : 1.15 });
  for (const q of [-1, 1]) { s.on(q < 0 ? s.sides.left : s.sides.right).box(0.1, 4.2, 0.1, lit(q < 0 ? PALETTE.magenta : 0x8a4cf0, 1.4), at(q * 5.6, 2.1, -2.6)); s.on(q < 0 ? s.sides.left : s.sides.right).box(0.1, 4.2, 0.1, lit(0x8a4cf0, 1.4), at(q * 5.8, 2.1, -0.4)); }
  // Two cameras on their stands and a warning lamp, seen when we look the other way.
  for (const q of [-1, 1]) { s.on().cylinder(0.05, 0.3, 1.3, 6, DARK, at(q * 2.9, 0.65, 4.4)); s.on().box(0.3, 0.34, 0.66, DARK, at(q * 2.9, 1.46, 4.3, q * 0.6)); }
  for (let i = 0; i < 5; i++) s.on(s.sides.top).box(0.34, 0.24, 0.3, DARK, at(-4 + i * 2, 4.6, 1.2, 0, 0.4));
  if (late) {
    // Two plain work lights, cables, and a ladder against a skyscraper.
    for (const [x, z, a] of [[-4.2, -1.2, 0.9], [4.4, 0.4, -1.2]] as const) { s.on().cylinder(0.02, 0.02, 2.1, 5, { color: 0xffb43c }, at(x, 1.05, z)); s.on().box(0.42, 0.26, 0.1, DARK, at(x, 2.14, z, a)); s.on().box(0.36, 0.2, 0.05, neon(0xfff6e2, 3), at(x + Math.sin(a) * 0.06, 2.14, z + Math.cos(a) * 0.06, a)); }
    for (const q of [-1, 1]) b.box(0.05, 3.1, 0.05, { color: 0xc8c4d4, metal: 0.4 }, at(-2.2 + q * 0.2, 1.5, -3.75, 0, 0.14)); for (let i = 0; i < 9; i++) b.box(0.4, 0.04, 0.05, { color: 0xc8c4d4, metal: 0.4 }, at(-2.2, 0.25 + i * 0.33, -3.57 - i * 0.047));
    for (let i = 0; i < 14; i++) s.on().cylinder(0.018, 0.018, 2 + rnd() * 2, 5, { color: 0x0c0b11 }, at((rnd() - 0.5) * 8, 0.02, -1.5 + rnd() * 5, rnd() * 3, Math.PI / 2));
    s.on(s.sides.left).box(0.05, 0.2, 0.46, { color: 0x3a1a20 }, at(-5.95, 2.7, 0.6)); s.text('LIVE', 0.42, 0.17, -5.9, 2.7, 0.6, { ry: Math.PI / 2, color: '#7a3a42', glow: 0.5, on: s.sides.left });
  }
  // A big screen that a scene can bring in, over the skyline on the left.
  const screens = new Pictures(1), big = new Mesh(new PlaneGeometry(2.6, 1.46), new MeshBasicMaterial({ map: screens.texture })), frame = new Group();
  const fb = new Builder(true); fb.box(2.76, 1.62, 0.06, DARK); const fm = new Mesh(fb.build(), surface);
  big.position.z = 0.04; frame.add(fm, big); frame.position.set(-2.6, 2.5, -3.4); frame.visible = false; frame.name = 'screen'; s.root.add(frame);
  return { root: s.done(), size: s.size, walls: s.walls, screens };
}

function control(room: Room, surface: SurfaceMaterial): StageSet {
  const s = new Shop({ x: 4.6, back: -3, front: 3.2, tall: 2.65 }, surface), empty = room === 'empty', b = s.on(s.sides.back), q = s.on(), { left, right, top } = s.sides;
  s.shell({ color: 0x16141f, rough: 0.85 }, { color: 0x1b1824, rough: 0.35 });
  // Forty screens in one piece, sharing one texture.
  const screens = new Pictures(4), panes: PlaneGeometry[] = [];
  screens.show = empty ? 'dark' : 'mixed';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) {
    const g = new PlaneGeometry(0.78, 0.36), i = (c * 5 + r * 3) % 15, tile = r === 1 && c === 6 ? 15 : i, uv = g.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((tile % 4) + uv.getX(k)) / 4, 1 - (Math.floor(tile / 4) + 1 - uv.getY(k)) / 4);
    g.translate(-3.87 + c * 0.86, 0.98 + (3 - r) * 0.42, -2.86);
    panes.push(g);
    b.box(0.83, 0.4, 0.08, DARK, at(-3.87 + c * 0.86, 0.98 + (3 - r) * 0.42, -2.92));
  }
  const wall = new Mesh(mergeGeometries(panes), new MeshBasicMaterial({ map: screens.texture }));
  panes.forEach((g) => g.dispose());
  s.sides.back.add(wall);
  // The console, with one red button, scuffed.
  q.box(6.4, 0.76, 0.62, { color: 0x2a2636, rough: 0.6 }, at(0.1, 0.38, -1.75)); q.box(6.5, 0.05, 0.82, { color: 0x423c52, rough: 0.5 }, at(0.1, 0.785, -1.68));
  for (let i = 0; i < 44; i++) { const x = -2.9 + (i % 22) * 0.28; if (Math.abs(x + 1.2) > 0.34) q.box(0.07, 0.025, 0.05, neon([0x3a6ac8, PALETTE.cyan, 0xffb43c, 0x59ff3c][(i * 7) % 4]!, empty ? 0.1 : 0.9), at(x, 0.82, i < 22 ? -1.9 : -1.78)); }
  q.box(0.17, 0.02, 0.17, { color: 0x8b879c, metal: 0.4, rough: 0.6 }, at(-1.2, 0.82, -1.52));
  // Red from above.
  for (const x of [-3, 0, 3]) s.on(top).box(0.08, 0.04, 5.4, neon(0xc8102e, empty ? 0.05 : 2.2), at(x, 2.62, 0.1));
  // The air vent, directly over the button.
  s.on(top).box(0.62, 0.05, 0.5, { color: 0x3a3646, metal: 0.4 }, at(-1.2, 2.63, -1.5)); for (let i = 0; i < 6; i++) s.on(top).box(0.54, 0.02, 0.03, { color: 0x0a090e }, at(-1.2, 2.6, -1.68 + i * 0.07));
  // By the door, a low table and the only warm thing in the room.
  q.box(1.0, 0.05, 0.6, WOOD, at(3.3, 0.45, 1.0)); for (const e of [-1, 1]) for (const f of [-1, 1]) q.box(0.05, 0.44, 0.05, WOOD, at(3.3 + e * 0.44, 0.22, 1.0 + f * 0.24));
  q.cylinder(0.05, 0.08, 0.22, 8, { color: 0x8a5a32 }, at(3.68, 0.58, 0.84)); q.cylinder(0.09, 0.17, 0.2, 9, neon(0xffc878, empty ? 0.2 : 1.9), at(3.68, 0.78, 0.84));
  q.box(3.2, 0.012, 2.6, { color: 0xb8a890, rough: 1 }, at(2.9, 0.006, 1.2));
  const d = s.on(right); d.box(0.05, 2.1, 0.95, { color: 0x3a3448, rough: 0.6 }, at(4.57, 1.05, 2.2)); for (const e of [-1, 1]) d.box(0.08, 2.15, 0.07, STEEL, at(4.55, 1.07, 2.2 + e * 0.51)); d.box(0.05, 0.05, 0.12, STEEL, at(4.52, 1.05, 1.86));
  // A young crew with coiled cables. Vane is at the end, grinning.
  const p = s.on(left);
  if (empty) p.box(0.012, 0.56, 0.86, { color: 0x3a3650, rough: 0.9 }, at(-4.59, 1.6, 0.5));
  else { p.box(0.03, 0.6, 0.9, WOOD, at(-4.58, 1.6, 0.5)); p.box(0.02, 0.52, 0.82, { color: 0xd8c8a8, glow: 0.12 }, at(-4.56, 1.6, 0.5)); for (let i = 0; i < 20; i++) { const z = 0.83 - (i % 10) * 0.073, y = 1.5 + Math.floor(i / 10) * 0.13, vane = i === 9; p.box(0.012, 0.13, 0.055, { color: vane ? 0x15131c : [0x5a6a8a, 0x8a4a3a, 0x4a7a5a][i % 3]!, glow: 0.1 }, at(-4.545, y - 0.05, z)); p.box(0.014, 0.05, 0.036, { color: 0xd8b49a, glow: 0.15 }, at(-4.543, y + 0.045, z)); if (i % 4 === 0) p.cylinder(0.03, 0.03, 0.012, 8, { color: 0x15131c }, at(-4.538, y - 0.06, z, 0, 0, Math.PI / 2)); } p.box(0.014, 0.008, 0.02, { color: 0xffffff, glow: 0.4 }, at(-4.535, 1.535, 0.173)); }
  return { root: s.done(), size: s.size, walls: s.walls, screens };
}

/** Three steps, a podium with a 1 on it, and an arch with a clock. Performers' left is the right of the picture. */
function stage(surface: SurfaceMaterial): StageSet {
  const s = new Shop({ x: 9, back: -7.5, front: 11, tall: 8 }, surface), rnd = createRng(91), b = s.on(s.sides.back), q = s.on();
  s.shell({ color: 0x100c1c, rough: 0.9 }, { color: 0x1c1630, rough: 0.35 });
  q.box(9.6, 0.5, 6.4, { color: 0x2a2146, rough: 0.4 }, at(0, -0.25, -2.6));
  for (let i = 0; i < 3; i++) { q.box(3.6 - i * 0.7, 0.2, 1.9 - i * 0.45, { color: 0x3a2d5e, rough: 0.35 }, at(0, 0.1 + i * 0.2, -3.9 - i * 0.1)); q.box(3.62 - i * 0.7, 0.03, 0.03, neon([PALETTE.cyan, PALETTE.magenta, PALETTE.amber][i]!, 1.7), at(0, 0.19 + i * 0.2, -2.95 - i * 0.325)); }
  q.box(0.9, 0.36, 0.6, { color: 0x4a3a78, rough: 0.3 }, at(0, 0.78, -4.15)); s.text('1', 0.4, 0.34, 0, 0.78, -3.84, { color: '#ffd98a', glow: 1.7 });
  // The arch. Its clock is drawn by the show.
  for (const e of [-1, 1]) { b.box(0.22, 4.4, 0.22, neon(PALETTE.magenta, 1.5), at(e * 3.2, 2.2, -5.3)); b.box(0.12, 4.9, 0.12, neon(PALETTE.cyan, 1.3), at(e * 3.75, 2.45, -5.7)); b.box(2.1, 0.2, 0.2, neon(PALETTE.magenta, 1.5), at(e * 2.25, 4.75, -5.3, 0, 0, e * -0.36)); b.box(2.5, 0.12, 0.12, neon(PALETTE.cyan, 1.3), at(e * 2.6, 5.35, -5.7, 0, 0, e * -0.36)); }
  b.box(2.3, 0.95, 0.2, DARK, at(0, 4.55, -5.3)); s.text('OVERDRIVE LIVE', 3, 0.45, 0, 5.75, -5.6, { glow: 1.1 });
  const face = new Pictures(1), clock = new Mesh(new PlaneGeometry(2.1, 0.8), new MeshBasicMaterial({ map: face.texture }));
  clock.position.set(0, 4.55, -5.19); s.sides.back.add(clock);
  let was = '';
  const show = (n: number | null, flash: boolean) => {
    const key = `${n} ${flash}`;
    if (key === was) return;
    was = key;
    const c = face.texture.image as HTMLCanvasElement, g = c.getContext('2d')!;
    g.fillStyle = '#0a0808'; g.fillRect(0, 0, c.width, c.height);
    if (n !== null && !flash) { g.fillStyle = '#ffc04a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "700 132px 'Jost Variable', sans-serif"; g.save(); g.scale(1.35, 1); g.fillText(String(n).padStart(2, '0'), c.width / 2.7, c.height * 0.54); g.restore(); }
    face.texture.needsUpdate = true;
  };
  show(null, false);
  // Fire door and ramp in the dark at stage left, and the stand with a red switch by Juno's spot.
  b.box(1.35, 2.5, 0.1, { color: 0x2a2634 }, at(6.2, 1.25, -6.2)); for (const e of [-1, 1]) b.box(0.1, 2.5, 0.2, STEEL, at(6.2 + e * 0.68, 1.25, -6.1)); b.box(0.5, 0.16, 0.06, neon(0x4aff8a, 1.4), at(6.2, 2.7, -6.1)); q.box(1.5, 0.1, 3.4, { color: 0x3a3548, rough: 0.7 }, at(5.6, 0.02, -4.5, 0.25, 0.02));
  q.box(0.06, 1.0, 0.06, DARK, at(-2.0, 0.5, -1.3)); q.box(0.24, 0.05, 0.2, { color: 0x3a3448 }, at(-2.0, 1.02, -1.3)); q.box(0.05, 0.05, 0.05, neon(0xc8102e, 1.6), at(-2.0, 1.07, -1.3));
  // A few thousand people, holding up lights and bedsheets.
  for (let r = 0; r < 7; r++) for (let k = 0; k < 30; k++) {
    const x = -8.7 + k * 0.6 + rnd() * 0.25, z = 4.2 + r * 0.85, y = -0.55 + r * 0.2 + rnd() * 0.12, tone: Finish = { color: [0x2f2848, 0x45304f, 0x26304e, 0x553040][k % 4]!, rough: 0.9 };
    q.box(0.4, 1.2, 0.24, tone, at(x, y + 0.6, z)); q.box(0.19, 0.24, 0.19, { color: [0x9a6a4c, 0xc89a78, 0x5e3e2c][(k + r) % 3]!, rough: 0.9 }, at(x, y + 1.32, z)); q.box(0.2, 0.09, 0.2, tone, at(x, y + 1.46, z));
    if (rnd() < 0.2) q.box(0.06, 0.11, 0.03, neon(rnd() < 0.5 ? PALETTE.cyan : 0xf5f2ff, 2.2), at(x + 0.2, y + 1.62, z - 0.12)); if (rnd() < 0.16) for (const e of [-1, 1]) q.box(0.07, 0.42, 0.07, tone, at(x + e * 0.2, y + 1.36, z, 0, 0, e * -0.3));
  }
  for (const e of [-1, 1]) for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) { const x = e * (5.6 + r * 0.8), z = -4 + k * 0.9 + rnd() * 0.2; if (e > 0 && z < -2.4) continue; const y = -0.4 + r * 0.25; q.box(0.3, 1.2, 0.4, { color: [0x2f2848, 0x45304f, 0x26304e][k % 3]!, rough: 0.9 }, at(x, y + 0.6, z)); q.box(0.19, 0.24, 0.19, { color: 0x9a6a4c, rough: 0.9 }, at(x, y + 1.32, z)); }
  q.box(17, 0.06, 0.06, STEEL, at(0, 0.75, 3.2)); for (let i = 0; i < 12; i++) q.box(0.05, 1.3, 0.05, STEEL, at(-8.2 + i * 1.5, 0.1, 3.2));
  return { root: s.done(), size: s.size, walls: s.walls, clock: show };
}

export function buildSet(room: Room, surface: SurfaceMaterial): StageSet {
  if (room === 'studio' || room === 'late') return studio(room === 'late', surface);
  if (room === 'control' || room === 'empty') return control(room, surface);
  if (room === 'stage') return stage(surface);
  if (room === 'garage' || room === 'potting' || room === 'tent' || room === 'cargo') return bay(room, surface);
  return smallRoom(room, surface);
}

/** Frees what a set or a prop owns. The one material everything shares stays. */
export function free(g: Object3D, shared: Material): void {
  g.removeFromParent();
  g.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    const m = o.material as MeshBasicMaterial;
    if (m !== shared) { m.map?.dispose(); m.dispose(); }
  });
}
