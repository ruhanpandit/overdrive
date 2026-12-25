import { CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Material, type Texture } from 'three';
import type { Place } from '../data/scenes';
import { createRng } from '../sim/rng';
import { PALETTE } from './palette';
import { at, Builder, type Finish, type SurfaceMaterial } from './surface';

export type Room = Exclude<Place, 'road'>;
/** Rooms float far above the track, where nothing else is. Half length and half width of the floor. */
export const ROOM = { height: 400, long: 8.5, wide: 7, tall: 4.6 };
/** Light inside: colour from above, from below, the lamp's colour and its strength. */
export const ROOM_LIGHT: Record<Room, { sky: number; ground: number; lamp: number; power: number }> = {
  studio: { sky: 0xb5a4ee, ground: 0x3a2040, lamp: 0xfff0e2, power: 1.9 },
  garage: { sky: 0x9fd2e8, ground: 0x2c2638, lamp: 0xe8f4ff, power: 2.2 },
  control: { sky: 0x7a6cc0, ground: 0x4a1420, lamp: 0xffb9b0, power: 1.7 },
  stage: { sky: 0xa898e6, ground: 0x45224a, lamp: 0xffeccf, power: 2 },
  late: { sky: 0x5a5488, ground: 0x1c1424, lamp: 0xffdcae, power: 1.35 },
  potting: { sky: 0xa8f0c0, ground: 0x24402a, lamp: 0xf4ffd8, power: 2.1 },
  tent: { sky: 0xb8c8ee, ground: 0x5a3820, lamp: 0xffd6a4, power: 1.9 },
  cargo: { sky: 0xd4dcf4, ground: 0x34384a, lamp: 0xffffff, power: 1.9 },
  empty: { sky: 0x565a78, ground: 0x15141c, lamp: 0xb8c4e8, power: 0.8 },
  corridor: { sky: 0xe2c8a4, ground: 0x4a2c28, lamp: 0xffe2b8, power: 1.6 },
  backstage: { sky: 0x9c9cc4, ground: 0x2c2230, lamp: 0xfff0dc, power: 1.8 },
  bedroom: { sky: 0x4c5488, ground: 0x15131f, lamp: 0x9ab8ff, power: 1.6 },
  truck: { sky: 0x707a9c, ground: 0x2a2018, lamp: 0xffd49a, power: 2 },
  cabin: { sky: 0x7c86b8, ground: 0x1c1624, lamp: 0xe8ecff, power: 1.7 },
  ceiling: { sky: 0x4a4668, ground: 0x4a2a20, lamp: 0xffe0b4, power: 1.5 },
};
/** The four sets that are another one dressed differently. */
const BASE: Partial<Record<Room, Room>> = { late: 'studio', empty: 'control', potting: 'garage', tent: 'garage', cargo: 'garage' };

/** Lettering on a wall. Drawn here, so there is no image to load. */
export function sign(text: string, w: number, h: number, color: string, back: string | null, glow: number): Mesh {
  const c = document.createElement('canvas'), k = 512 / w;
  c.width = 512;
  c.height = Math.round(h * k);
  const g = c.getContext('2d')!;
  if (back) { g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); }
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = c.height * 0.8;
  do { g.font = `italic 700 ${size}px 'Jost Variable', sans-serif`; size *= 0.94; } while (g.measureText(text).width > c.width * 0.92);
  g.fillText(text, c.width / 2, c.height * 0.54);
  const map: Texture = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: !back, color: new Color(glow, glow, glow), fog: false }));
}

/** Local axes match people: +Z is toward the usual camera, and the back wall is at -Z. */
export function buildRoom(room: Room, surface: SurfaceMaterial): Group {
  const g = new Group(), b = new Builder(), { long, wide, tall } = ROOM, kind = BASE[room] ?? room, rnd = createRng(kind.length * 31 + 7);
  const [wallColor, floorColor] = ({ studio: [0x1a1430, 0x17122a], garage: [0x24222e, 0x2c2b35], control: [0x121019, 0x15131c], stage: [0x100c1c, 0x1c1630], potting: [0x2f5a48, 0x4a3a2a], tent: [0xb09a74, 0x8a7a64], cargo: [0x9aa2b8, 0x5a6074], corridor: [0x6a4a4a, 0x5a2430], backstage: [0x2e2a3a, 0x24202c], bedroom: [0x2a2a40, 0x24202e] } as Partial<Record<Room, [number, number]>>)[room] ?? [0x0c0b12, 0x121018];
  const wall: Finish = { color: wallColor, rough: 0.9 }, floor: Finish = { color: floorColor, rough: kind === 'garage' ? 0.65 : kind === 'studio' || kind === 'control' || kind === 'stage' ? 0.3 : 0.9 };
  const dark: Finish = { color: 0x15131c, rough: 0.6 }, metal: Finish = { color: 0x5b5a6c, rough: 0.45, metal: 0.5 };
  // Lights go down after hours.
  const lit = room === 'late' || room === 'empty' ? 0.14 : 1, neon = (color: number, glow = 2.2): Finish => (lit < 1 ? { color: new Color(color).multiplyScalar(0.4).getHex(), glow: glow * lit } : { color, glow });
  const h = room === 'stage' ? 9 : tall;
  b.box(wide * 2, 0.2, long * 2, floor, at(0, -0.1, 0));
  b.box(wide * 2, 0.2, long * 2, wall, at(0, h + 0.1, 0));
  for (const s of [-1, 1]) {
    b.box(0.2, h, long * 2, wall, at(s * (wide + 0.1), h / 2, 0));
    b.box(wide * 2, h, 0.2, wall, at(0, h / 2, s * (long + 0.1)));
  }
  const text = (t: string, w: number, hh: number, x: number, y: number, z: number, color = '#ffffff', back: string | null = null, glow = 1, ry = 0) => {
    const m = sign(t, w, hh, color, back, glow * (lit < 1 ? 0.35 : 1));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    g.add(m);
  };

  if (kind === 'studio') {
    // The host's desk, with a name on it, before a skyline of light.
    b.box(3.3, 0.09, 0.95, { color: 0x57507a, rough: 0.35 }, at(0, 1.0, 0.85));
    b.box(2.9, 0.92, 0.6, { color: 0x2a1f4a, rough: 0.35 }, at(0, 0.5, 0.85));
    b.box(3.32, 0.04, 0.97, neon(PALETTE.magenta, 1.5), at(0, 0.93, 0.85));
    b.box(2.92, 0.05, 0.62, neon(PALETTE.cyan, 2.2), at(0, 0.05, 0.85));
    b.box(0.34, 0.02, 0.24, { color: 0xf5f2ff, rough: 0.8 }, at(0.5, 1.055, 0.8, 0.2));
    b.cylinder(0.045, 0.04, 0.12, 6, neon(PALETTE.cyan, 0.7), at(-0.75, 1.105, 0.75));
    text('JUNO', 1.5, 0.46, 0, 0.64, 1.16, '#ffffff', '#c8102e', 0.95);
    for (let i = 0; i < 26; i++) {
      const x = -6.3 + i * 0.504, t = 0.5 + rnd() * 1.9;
      b.box(0.42, t, 0.12, { color: i % 3 ? 0x2b2168 : 0x4a1c6a, glow: 0.55 }, at(x, t / 2 + 0.3, -5.4 - rnd() * 0.5));
      for (let k = 0; k < t * 3; k++) if (rnd() < 0.55) b.box(0.09, 0.09, 0.05, neon(rnd() < 0.5 ? PALETTE.windowPink : PALETTE.windowBlue, 1.1), at(x + (rnd() - 0.5) * 0.24, 0.5 + k * 0.3, -5.3));
    }
    b.box(13.4, 0.07, 0.07, neon(PALETTE.magenta), at(0, 0.3, -5.1));
    b.box(13.4, 0.07, 0.07, neon(PALETTE.cyan), at(0, 4.1, -5.1));
    text('OVERDRIVE LIVE', 3.3, 0.48, 2.5, 2.75, -4.9);
    for (const s of [-1, 1]) {
      b.box(0.12, 3.6, 0.12, neon(s < 0 ? PALETTE.magenta : PALETTE.cyan, 1.4), at(s * 4.3, 1.8, -3.2));
      b.box(0.12, 3.6, 0.12, neon(s < 0 ? PALETTE.cyan : PALETTE.magenta, 1.4), at(s * 5.6, 1.8, -1.6));
      // Studio cameras.
      b.cylinder(0.06, 0.32, 1.3, 6, dark, at(s * 3.4, 0.65, 4.4));
      b.box(0.32, 0.36, 0.7, dark, at(s * 3.4, 1.48, 4.3, s * 0.65));
    }
  } else if (kind === 'garage') {
    for (const x of [-4.2, 0, 4.2]) b.box(0.16, 0.06, 12, neon(0xdff2ff, 2.4), at(x, tall - 0.1, 0));
    for (const s of [-1, 1]) {
      // Tool cabinets, shelves and tyres along both ends.
      for (let i = 0; i < 6; i++) {
        const x = -5.4 + i * 2.1, z = s * (long - 0.55), tint = i % 2 ? 0xb01030 : 0x2b3350;
        b.box(1.7, 1.15, 0.8, { color: tint, rough: 0.45, metal: 0.2 }, at(x, 0.6, z));
        for (let k = 0; k < 4; k++) b.box(1.5, 0.03, 0.84, metal, at(x, 0.25 + k * 0.27, z));
        b.box(1.8, 0.06, 0.9, metal, at(x, 1.2, z));
        if (i % 2) for (let k = 0; k < 3; k++) b.box(0.2 + rnd() * 0.3, 0.12 + rnd() * 0.3, 0.3, { color: [0xffb43c, 0x0d6e8c, 0xeceaf6][k]!, rough: 0.7 }, at(x - 0.55 + k * 0.5, 1.36, z));
        else b.box(1.1, 0.62, 0.05, neon(PALETTE.cyan, 0.55), at(x, 1.65, z));
      }
      b.box(12.6, 0.08, 0.08, neon(s < 0 ? PALETTE.magenta : PALETTE.cyan), at(0, 2.75, s * (long - 0.1)));
      for (let k = 0; k < 4; k++) for (const z of [-5.2, 3.6]) b.cylinder(0.38, 0.38, 0.27, 10, { color: 0x111015, rough: 0.95 }, at(s * 6.1, 0.14 + k * 0.28, z));
      b.box(0.06, 0.08, 14, neon(PALETTE.amber, 1.8), at(s * (wide - 0.05), 2.75, 0));
    }
    // Painted bay for the car.
    for (const s of [-1, 1]) b.box(0.1, 0.012, 5.6, { color: 0xffb43c, rough: 0.8 }, at(-1.7 + s * 1.5, 0.006, -4));
    text('BAY 6', 1.7, 0.52, 0, 3.1, -long + 0.03);
    text('BAY 6', 1.7, 0.52, 0, 3.1, long - 0.03, '#ffffff', null, 1, Math.PI);
    if (room === 'potting') {
      // Glazing bars, benches of ferns, and leaves in the tool racks.
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { b.box(0.07, tall, 0.1, { color: 0xdfe8dc }, at(-6.4 + i * 1.6, tall / 2, s * (long - 0.05))); b.box(0.1, tall, 0.07, { color: 0xdfe8dc }, at(s * (wide - 0.05), tall / 2, -7 + i * 1.75)); }
      for (let i = 0; i < 46; i++) { const s = i % 2 ? -1 : 1, x = -6 + rnd() * 12, z = s * (long - 1 - rnd() * 0.6), y = 1.2 + rnd() * 0.3, c = [0x3fae5a, 0x67d47a, 0x2b8a5c][i % 3]!; b.cylinder(0.14, 0.1, 0.2, 6, { color: 0xa8583a, rough: 0.9 }, at(x, y, z)); for (let k = 0; k < 5; k++) b.box(0.07, 0.62, 0.02, { color: c, rough: 0.8, glow: 0.28 }, at(x + Math.sin(k * 1.3) * 0.16, y + 0.35, z + Math.cos(k * 1.3) * 0.16, k * 1.3, 0.55)); }
    }
    if (room === 'tent') {
      for (const s of [-1, 1]) { b.box(8.4, 0.05, long * 2, { color: 0xc4ae86, rough: 0.95 }, at(s * 3.6, 3.7, 0, 0, 0, s * -0.42)); for (let i = 0; i < 6; i++) b.cylinder(0.05, 0.05, 3.4, 5, { color: 0x8a6a42 }, at(s * 4.4, 1.7, -7.4 + i * 3)); }
      b.box(0.6, 0.7, 0.35, { color: 0x3a3a44 }, at(-2.4, 0.35, -1.6, 0.4)); b.box(0.5, 0.45, 0.04, neon(0xff7a2c, 2.2), at(-2.32, 0.38, -1.41, 0.4));
      for (let i = 0; i < 9; i++) b.box(0.8, 0.5, 0.6, { color: i % 2 ? 0x5a6a4a : 0x7a6a4a, rough: 0.9 }, at(2.6 + (i % 3) * 0.86, 0.25 + Math.floor(i / 3) * 0.51, -2.6));
    }
    if (room === 'cargo') {
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { b.box(1.5, 2.3, 0.12, { color: i % 2 ? 0xd4d8e6 : 0xb8bfd2, rough: 0.6 }, at(-5.6 + i * 1.62, 3.1, s * (long - 0.06))); b.box(0.12, 2.6, 1.6, { color: 0xc4cadb, rough: 0.6 }, at(s * (wide - 0.06), 1.6, -6.4 + i * 1.8)); }
      // The planet, through a round window.
      b.cylinder(1.25, 1.25, 0.1, 18, { color: 0x3a4056 }, at(3.4, 2.75, -long + 0.2, 0, Math.PI / 2)); b.cylinder(1.08, 1.08, 0.12, 18, { color: 0x05060e }, at(3.4, 2.75, -long + 0.22, 0, Math.PI / 2)); b.cylinder(0.92, 0.92, 0.13, 18, { color: 0x3a7ac8, glow: 0.55 }, at(3.25, 2.6, -long + 0.24, 0, Math.PI / 2));
      for (let i = 0; i < 4; i++) b.box(0.5, 0.02, 0.02, { color: 0xeaf4ff, glow: 0.7 }, at(3 + rnd() * 0.5, 2.1 + i * 0.27, -long + 0.32));
    }
  } else if (kind === 'control') {
    for (const s of [-1, 1]) {
      // Walls of screens at both ends, each showing a scrap of the show.
      for (let r = 0; r < 3; r++) for (let q = 0; q < 7; q++) {
        const x = -5.4 + q * 1.8, y = 1.55 + r * 1.02, z = s * (long - 0.2), f = -s;
        b.box(1.68, 0.94, 0.12, dark, at(x, y, z));
        b.box(1.56, 0.82, 0.03, neon([0x1b2f6a, 0x51205e, 0x0f4552, 0x5a1826][Math.floor(rnd() * 4)]!, 0.7), at(x, y, z + f * 0.07));
        b.box(1.56, 0.03 + rnd() * 0.1, 0.03, neon(rnd() < 0.5 ? PALETTE.cyan : PALETTE.magenta, 0.9), at(x, y - 0.12, z + f * 0.09));
        for (let k = 0; k < 4; k++) b.box(0.1 + rnd() * 0.25, 0.08 + rnd() * 0.35, 0.03, neon([PALETTE.windowPink, PALETTE.windowBlue, 0xffb43c][k % 3]!, 0.7), at(x - 0.6 + k * 0.38, y + 0.05 + rnd() * 0.1, z + f * 0.08));
      }
      b.box(12.6, 0.85, 0.9, { color: 0x24202f, rough: 0.6 }, at(0, 0.42, s * (long - 0.95)));
      for (let k = 0; k < 40; k++) b.box(0.1, 0.03, 0.08, neon([0xc8102e, PALETTE.cyan, 0xffb43c][k % 3]!, 1.6), at(-6 + k * 0.31, 0.87, s * (long - 0.75 - rnd() * 0.4)));
      b.box(0.08, 0.08, 16, neon(0xc8102e, 2.4), at(s * (wide - 0.05), 3.9, 0));
      b.box(0.08, 0.08, 16, neon(0xc8102e, 1.6), at(s * (wide - 0.05), 0.12, 0));
      for (let k = 0; k < 5; k++) b.box(0.3, 3.4, 0.5, { color: 0x1d1a28, rough: 0.7 }, at(s * (wide - 0.2), 2, -6 + k * 3));
    }
    text('CONTROL', 3, 0.5, 0, 4.32, -long + 0.03, '#ff5a6a');
  } else if (kind === 'stage') {
    // Bedsheets with a name on them. The paint has run.
    for (const [x, y, ry] of [[-4.6, 2.7, 0.35], [4.7, 2.4, -0.35]] as const) { text('T.B.C.', 1.9, 1.05, x, y, -4.3, '#b01030', '#e9e4da', 0.8, ry); for (let k = 0; k < 5; k++) b.box(0.03, 0.2 + rnd() * 0.3, 0.012, { color: 0xb01030, rough: 0.9 }, at(x - 0.5 + k * 0.25, y - 0.45, -4.27, ry)); }
    // Winner's stage: steps, an arch of light, and a crowd on both sides.
    for (const [x, y, w] of [[0, 0.75, 2], [-2.1, 0.5, 2], [2.1, 0.3, 2]] as const) { b.box(w, y, 1.5, { color: 0x2a2146, rough: 0.35 }, at(x, y / 2, -2.6)); b.box(w + 0.02, 0.05, 1.52, neon(x ? PALETTE.cyan : PALETTE.amber), at(x, y - 0.05, -2.6)); }
    text('1', 0.6, 0.5, 0, 0.4, -1.83);
    for (let i = 0; i < 3; i++) {
      const w = 5 + i * 0.7, z = -5 - i * 0.7, c = [PALETTE.amber, PALETTE.magenta, PALETTE.cyan][i]!;
      for (const s of [-1, 1]) { b.box(0.16, 4.6 + i * 0.7, 0.16, neon(c, 1.15), at(s * w, (4.6 + i * 0.7) / 2, z)); b.box(w * 1.06, 0.16, 0.16, neon(c, 1.15), at(s * w * 0.5, 5.6 + i * 0.7, z, 0, 0, s * -0.38)); }
    }
    text('OVERDRIVE LIVE', 6.4, 0.95, 0, 3.6, -5.2);
    for (const s of [-1, 1]) for (let r = 0; r < 4; r++) for (let k = 0; k < 19; k++) {
      // Heads and shoulders in the dark, some holding up a light.
      const x = -6.5 + k * 0.72 + rnd() * 0.25, z = s * (6.4 + r * 0.6), y = r * 0.42 + rnd() * 0.12, tone: Finish = { color: [0x2a2440, 0x39264a, 0x1f2a44][k % 3]!, rough: 0.9 };
      b.box(0.44, 0.9 + y, 0.26, tone, at(x, (0.9 + y) / 2, z));
      b.box(0.2, 0.25, 0.2, tone, at(x, 1.06 + y, z));
      if (rnd() < 0.24) b.box(0.07, 0.12, 0.03, neon(rnd() < 0.5 ? PALETTE.cyan : 0xf5f2ff, 2.2), at(x + 0.2, 1.42 + y, z - s * 0.16));
    }
    for (let k = 0; k < 60; k++) b.box(0.05, 0.012, 0.08, neon([PALETTE.amber, PALETTE.magenta, PALETTE.cyan][k % 3]!, 0.8), at((rnd() - 0.5) * 11, 0.01, (rnd() - 0.5) * 9, rnd() * 3));
  }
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
      b.box(0.9, 2.1, 0.06, { color: 0x5a3426, rough: 0.6 }, at(-1.35, 1.05, -2.6)); b.box(3.6, 0.1, 4, { color: 0x4a3a3c }, at(-3.6, -0.04, -1.6)); b.box(0.1, 3, 4, { color: 0xb09078 }, at(-5.2, 1.5, -1.6));
      b.box(1.6, 0.4, 2, { color: 0xeceaf6 }, at(-4, 0.5, -1.9, 0.3, 0, 0.5)); b.box(0.7, 0.9, 0.5, { color: 0x6a4430 }, at(-2.6, 0.3, -1, 0.6, 0, 1.3));
      for (let i = 0; i < 16; i++) b.box(0.22, 0.01, 0.28, { color: i % 3 ? 0xf5f2ff : 0x0d6e8c, rough: 0.9 }, at(-3.6 + rnd() * 2.4, 0.03 + rnd() * 0.03, -2.6 + rnd() * 2, rnd() * 3));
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
      b.box(0.46, 0.2, 0.02, { color: 0x4a4450 }, at(0, 1.82, 0.42, 0, 0.5)); b.box(0.2, 0.15, 0.012, { color: 0xf5f2ff, glow: 0.25 }, at(0, 1.8, 0.45, 0, 0.5)); b.box(0.1, 0.05, 0.012, { color: 0xc8102e, glow: 0.3 }, at(-0.02, 1.785, 0.462, 0, 0.5)); b.cylinder(0.022, 0.022, 0.012, 8, { color: 0xffb43c, glow: 0.6 }, at(0.065, 1.83, 0.445, 0, 2.07));
      b.box(0.12, 0.05, 0.12, neon(0xffdca8, 2.4), at(-0.75, 1.84, 0.2));
    } else b.box(0.3, 0.09, 0.02, neon(PALETTE.cyan, 0.8), at(0, 0.98, 0.86));
    // Street lights going by outside.
    const lights = new Builder();
    for (let i = 0; i < 12; i++) lights.box(0.06, 0.5 + rnd() * 1.4, 0.5 + rnd() * 1.2, { color: [PALETTE.magenta, PALETTE.cyan, 0xffb43c][i % 3]!, glow: 0.9 }, at(4 + rnd() * 2, 0.8 + rnd() * 1.4, -8 + i * 2.7));
    const passing = new Mesh(lights.build(), surface);
    g.add(passing);
    if (!truck) g.userData.tick = (t: number) => { passing.position.z = -((t * 26) % 16); };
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
  g.position.y = ROOM.height;
  return g;
}

export function disposeRoom(g: Group, shared: Material): void {
  g.removeFromParent();
  g.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    const m = o.material as MeshBasicMaterial;
    if (m !== shared) { m.map?.dispose(); m.dispose(); }
  });
}
