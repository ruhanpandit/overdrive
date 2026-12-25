import { Group, Mesh } from 'three';
import { createRng } from '../../sim/rng';
import { PALETTE } from '../palette';
import { at, Builder, type Finish, type SurfaceMaterial } from '../surface';
import { HIGH, type Room, type StageSet } from './sets';
import { sign } from './sign';

/** Corridors, a bedroom, two cabs and the space above a ceiling. Each has the sides its shots need, in a dark box. */
export function smallRoom(room: Room, surface: SurfaceMaterial): StageSet {
  const g = new Group(), b = new Builder(true), rnd = createRng(room.length * 31 + 7), size = { x: 7, back: -8.5, front: 8.5, tall: 4.6 };
  const neon = (color: number, glow = 2.2): Finish => ({ color, glow });
  let tick: ((t: number) => void) | undefined;
  b.box(14, 0.2, 17, { color: 0x121018, rough: 0.9 }, at(0, -0.1, 0)); b.box(14, 0.2, 17, { color: 0x0c0b12, rough: 0.9 }, at(0, 4.7, 0));
  for (const s of [-1, 1]) { b.box(0.2, 4.6, 17, { color: 0x0c0b12, rough: 0.9 }, at(s * 7.1, 2.3, 0)); b.box(14, 4.6, 0.2, { color: 0x0c0b12, rough: 0.9 }, at(0, 2.3, s * 8.6)); }
  const text = (t: string, w: number, hh: number, x: number, y: number, z: number, color = '#ffffff', back: string | null = null, glow = 1, ry = 0) => { const m = sign(t, w, hh, color, back, glow); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  if (room === 'corridor' || room === 'backstage') {
    const hotel = room === 'corridor', side: Finish = { color: hotel ? 0x8a6a5c : 0x3a3648, rough: 0.9 };
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) if (!(hotel && s < 0 && i === 3)) b.box(0.15, 3, 2.02, side, at(s * 1.75, 1.5, -7.6 + i * 2));
    b.box(3.6, 0.1, 16, { color: hotel ? 0xc4b09a : 0x24202c, rough: 0.9 }, at(0, 3, 0));
    b.box(3.4, 3, 0.1, side, at(0, 1.5, -7.9));
    for (let i = 0; i < 5; i++) b.box(hotel ? 0.3 : 0.12, 0.05, hotel ? 0.3 : 1.2, neon(hotel ? 0xffdca8 : 0xe8f0ff, 2), at(0, 2.93, -6.5 + i * 2.6));
    if (hotel) {
      b.box(1.5, 0.012, 16, { color: 0x8a2a3a, rough: 1 }, at(0, 0.01, 0));
      for (const [s, z] of [[1, -1.6], [1, -5.6], [-1, -5.6], [1, 2.4]] as const) { b.box(0.06, 2.1, 0.95, { color: 0x5a3426, rough: 0.6 }, at(s * 1.66, 1.05, z)); b.box(0.05, 0.12, 0.18, { color: 0xe8c878, glow: 0.3 }, at(s * 1.64, 1.6, z)); }
      // The open door, and the room behind it turned over.
      const paper: Finish = { color: 0xb09078, rough: 0.95 }, wood: Finish = { color: 0x5a3426, rough: 0.6 };
      for (const e of [-1, 1]) { b.box(0.15, 3, 0.25, side, at(-1.75, 1.5, -1.6 + e * 0.875)); b.box(0.2, 2.2, 0.07, wood, at(-1.74, 1.1, -1.6 + e * 0.75)); b.box(3.5, 3, 0.1, paper, at(-3.55, 1.5, -1.6 + e * 2)); }
      b.box(0.15, 0.85, 1.6, side, at(-1.75, 2.6, -1.6)); b.box(0.2, 0.07, 1.57, wood, at(-1.74, 2.2, -1.6)); b.box(0.9, 2.1, 0.05, wood, at(-2.25, 1.05, -0.82));
      b.box(3.6, 0.1, 4, { color: 0x4a3a3c }, at(-3.6, -0.04, -1.6)); b.box(3.6, 0.1, 4, { color: 0xc4b09a }, at(-3.6, 3, -1.6)); b.box(0.1, 3, 4, paper, at(-5.2, 1.5, -1.6));
      // Mattress on its side, drawers in a stack, and a lamp still on.
      b.box(0.24, 1.35, 1.9, { color: 0xeceaf6, rough: 0.95 }, at(-4.75, 0.72, -2.5, 0, 0, 0.14)); b.box(1.2, 0.3, 1.9, { color: 0x6a4430 }, at(-4.0, 0.15, -2.6));
      for (let i = 0; i < 4; i++) { b.box(0.45, 0.17, 0.62, { color: i % 2 ? 0x7a5038 : 0x6a4430, rough: 0.7 }, at(-3.6, 0.09 + i * 0.18, -0.85, i * 0.13 - 0.2)); b.box(0.02, 0.03, 0.12, { color: 0xe8c878 }, at(-3.37, 0.09 + i * 0.18, -0.85, i * 0.13 - 0.2)); }
      b.cylinder(0.03, 0.09, 0.3, 8, { color: 0xb8863c }, at(-3.6, 0.87, -0.85)); b.cylinder(0.1, 0.19, 0.24, 9, neon(0xffd08a, 1.7), at(-3.6, 1.12, -0.85));
      for (let i = 0; i < 16; i++) b.box(0.22, 0.01, 0.28, { color: i % 3 ? 0xf5f2ff : 0x0d6e8c, rough: 0.9 }, at(-3.6 + rnd() * 1.6, 0.03 + rnd() * 0.03, -2.2 + rnd() * 1.4, rnd() * 3));
    } else {
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.cylinder(0.03, 0.03, 15.6, 5, { color: [0x15131c, 0x4a1c2a, 0x1c3a4a][i % 3]! }, at(s * 1.6, 2.2 + i * 0.08, 0, 0, Math.PI / 2));
      for (let i = 0; i < 4; i++) b.box(0.6, 0.62, 0.5, { color: 0x1b1824, rough: 0.5 }, at(1.3, 0.31 + (i % 2) * 0.63, -3.4 - Math.floor(i / 2) * 0.7));
      text('ON AIR', 1.1, 0.36, 0, 2.5, -7.82, '#ffffff', '#c8102e', 1.2);
    }
  } else if (room === 'bedroom') {
    // Seated on the end of the bed, facing a television that only shows as light, and as a picture in the mirror behind.
    b.box(1.7, 0.42, 2, { color: 0x5a3a34 }, at(0, 0.21, -1.1)); b.box(1.68, 0.16, 1.96, { color: 0xbcc0dc, rough: 0.95 }, at(0, 0.46, -1.1)); b.box(1.3, 0.16, 0.4, { color: 0xeceaf6 }, at(0, 0.6, -1.85));
    b.box(6, 3.2, 0.1, { color: 0x3a3a58, rough: 0.95 }, at(0, 1.6, -2.7)); b.box(0.5, 0.5, 0.45, { color: 0x4a2c24 }, at(-1.4, 0.25, -2.2)); b.cylinder(0.09, 0.16, 0.24, 8, { color: 0x8a7a6a }, at(-1.4, 0.72, -2.2));
    b.box(1.9, 1.15, 0.05, { color: 0x15131c }, at(1.3, 1.62, -2.62)); b.box(1.78, 1.03, 0.05, { color: 0x35508a, glow: 0.9 }, at(1.3, 1.62, -2.59));
    // On the screen: a younger champion with arms up, and a car on fire a long way behind.
    b.box(0.2, 0.34, 0.03, { color: 0x8a4cf0, glow: 1 }, at(1, 1.4, -2.56)); b.box(0.13, 0.14, 0.03, { color: 0xb07a58, glow: 0.9 }, at(1, 1.66, -2.56)); for (const s of [-1, 1]) b.box(0.06, 0.32, 0.03, { color: 0x8a4cf0, glow: 1 }, at(1 + s * 0.16, 1.68, -2.56, 0, 0, s * -0.4));
    for (let i = 0; i < 5; i++) b.box(0.09, 0.09 + rnd() * 0.14, 0.03, { color: 0xff7a1c, glow: 1.8 }, at(1.65 + i * 0.07, 1.4 + rnd() * 0.08, -2.55, 0, 0, i)); b.box(0.36, 0.09, 0.03, { color: 0x0c0b11 }, at(1.79, 1.31, -2.55));
  } else if (room === 'cabin' || room === 'truck') {
    const truck = room === 'truck', half = truck ? 1 : 0.62, trimmed: Finish = { color: truck ? 0x3a3440 : 0x24212e, rough: 0.8 };
    for (const x of truck ? [0, -0.95] : [0]) { b.box(0.56, 0.14, 0.55, { color: 0x15131c, rough: 0.8 }, at(x, 0.36, 0)); b.box(0.54, 1.0, 0.14, { color: 0x1d1a28, rough: 0.8 }, at(x, 0.9, -0.27, 0, -0.12)); b.box(0.3, 0.22, 0.12, { color: 0x1d1a28, rough: 0.8 }, at(x, 1.5, -0.33)); }
    // Belts, wheel, dash, door and pillars. The passenger's side stays open for the camera.
    if (!truck) for (const s of [-1, 1]) b.box(0.05, 0.46, 0.012, { color: 0xc8102e }, at(s * 0.115, 0.83, 0.12, 0, -0.1, s * -0.08));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, d = truck ? 0.23 : 0.17; b.box(0.03, d * 0.68, 0.035, { color: 0x0c0b11, rough: 0.5 }, at(Math.cos(a) * d, 0.98 + Math.sin(a) * d * 0.92, 0.56 - Math.sin(a) * 0.05, 0, 0, a)); }
    b.box(0.3, 0.035, 0.03, { color: 0x5b5a6c }, at(0, 0.98, 0.56)); b.box(0.05, 0.05, 0.4, { color: 0x0c0b11 }, at(0, 0.9, 0.74, 0, 0.3));
    b.box(half * 2 + 0.9, 0.24, 0.42, trimmed, at(truck ? 0 : -0.45, 0.8, truck ? 1.0 : 1.06));
    b.box(0.08, 0.95, 2.1, trimmed, at(half + 0.06, 0.45, 0)); b.box(0.07, 0.08, 2.1, trimmed, at(half + 0.06, 1.66, 0)); for (const z of [-0.75, 1]) b.box(0.07, 0.8, 0.08, trimmed, at(half + 0.06, 1.3, z, 0, z > 0 ? -0.4 : 0));
    b.box(half * 2 + 1.2, 0.07, 1.7, trimmed, at(-0.3, 1.9, -0.15)); b.box(half * 2 + 1.4, 2, 0.08, { color: 0x15131c, rough: 0.9 }, at(-0.3, 0.95, -0.85));
    if (truck) {
      // Two piles of money, a drawing on the sun visor, and a gap where the second half goes.
      for (let i = 0; i < 4; i++) b.box(0.17, 0.014, 0.08, { color: i % 2 ? 0x7ac08a : 0x5a9c6c, rough: 0.9 }, at(-0.36, 0.93 + i * 0.015, 0.98, i * 0.12)); b.box(0.22, 0.012, 0.13, { color: 0xe9dfc4 }, at(0.38, 0.93, 0.98, 0.2));
      b.box(0.46, 0.2, 0.02, { color: 0x4a4450 }, at(0, 1.82, 0.42, 0, 0.5));
      b.box(0.12, 0.05, 0.12, neon(0xffdca8, 2.4), at(-0.75, 1.84, 0.2));
    } else b.box(0.3, 0.09, 0.02, neon(PALETTE.cyan, 0.8), at(0, 0.98, 0.86));
    // Street lights going by outside.
    const lights = new Builder(true);
    for (let i = 0; i < 12; i++) lights.box(0.06, 0.5 + rnd() * 1.4, 0.5 + rnd() * 1.2, { color: [PALETTE.magenta, PALETTE.cyan, 0xffb43c][i % 3]!, glow: 0.9 }, at(4 + rnd() * 2, 0.8 + rnd() * 1.4, -8 + i * 2.7));
    const passing = new Mesh(lights.build(), surface);
    g.add(passing);
    if (!truck) tick = (t: number) => { passing.position.z = -((t * 26) % 16); };
  } else if (room === 'ceiling') {
    for (let i = 0; i < 9; i++) b.box(6, 0.16, 0.12, { color: 0x4a4658, metal: 0.4, rough: 0.6 }, at(0, 1.42, -3 + i * 0.8));
    for (const x of [-1.1, 1.1]) { b.box(0.14, 0.2, 9, { color: 0x5b5666, metal: 0.4, rough: 0.6 }, at(x, 0.05, 0)); b.box(0.1, 1.5, 0.1, { color: 0x4a4658 }, at(x, 0.7, -0.9)); }
    for (let i = 0; i < 26; i++) b.cylinder(0.022, 0.022, 7, 5, { color: [0xc8102e, 0x15131c, 0x1c5a7a, 0xffb43c, 0x3a3550][i % 5]!, rough: 0.6 }, at(-1.7 + rnd() * 3.4, 0.98 + rnd() * 0.36, -0.75 - rnd() * 1.6, 1.57 + (rnd() - 0.5) * 0.5, Math.PI / 2));
    b.box(0.34, 0.3, 0.1, { color: 0x8b879c, rough: 0.5 }, at(-0.42, 0.72, 0.2)); b.box(0.12, 0.1, 0.03, { color: 0x0c0b11 }, at(-0.42, 0.74, 0.26)); b.box(0.04, 0.04, 0.03, neon(0x59ff3c, 2), at(-0.32, 0.8, 0.26));
    b.box(3, 0.05, 6, { color: 0x24202c, rough: 1 }, at(0, -0.02, 0)); for (let i = 0; i < 5; i++) b.box(0.4, 0.012, 0.03, neon(0xc8102e, 1.4), at(-1 + i * 0.5, 0.02, -1.1));
  }
  const shell = new Mesh(b.build(), surface);
  shell.receiveShadow = true;
  g.add(shell);
  g.position.y = HIGH;
  return { root: g, size, walls: [], tick };
}
