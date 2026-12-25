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
};

/** Lettering on a wall. Drawn here, so there is no image to load. */
function sign(text: string, w: number, h: number, color: string, back: string | null, glow: number): Mesh {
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
  const g = new Group(), b = new Builder(), { long, wide, tall } = ROOM, rnd = createRng(room.length * 31 + 7);
  const wall: Finish = { color: { studio: 0x1a1430, garage: 0x24222e, control: 0x121019, stage: 0x100c1c }[room], rough: 0.9 };
  const floor: Finish = { color: { studio: 0x17122a, garage: 0x2c2b35, control: 0x15131c, stage: 0x1c1630 }[room], rough: room === 'garage' ? 0.65 : 0.3 };
  const dark: Finish = { color: 0x15131c, rough: 0.6 }, metal: Finish = { color: 0x5b5a6c, rough: 0.45, metal: 0.5 };
  const neon = (color: number, glow = 2.2): Finish => ({ color, glow });
  const h = room === 'stage' ? 9 : tall;
  b.box(wide * 2, 0.2, long * 2, floor, at(0, -0.1, 0));
  b.box(wide * 2, 0.2, long * 2, wall, at(0, h + 0.1, 0));
  for (const s of [-1, 1]) {
    b.box(0.2, h, long * 2, wall, at(s * (wide + 0.1), h / 2, 0));
    b.box(wide * 2, h, 0.2, wall, at(0, h / 2, s * (long + 0.1)));
  }
  const text = (t: string, w: number, hh: number, x: number, y: number, z: number, color = '#ffffff', back: string | null = null, glow = 1, ry = 0) => {
    const m = sign(t, w, hh, color, back, glow);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    g.add(m);
  };

  if (room === 'studio') {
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
    text('OVERDRIVE LIVE', 4.6, 0.66, 0, 2.55, -4.9);
    for (const s of [-1, 1]) {
      b.box(0.12, 3.6, 0.12, neon(s < 0 ? PALETTE.magenta : PALETTE.cyan, 1.4), at(s * 4.3, 1.8, -3.2));
      b.box(0.12, 3.6, 0.12, neon(s < 0 ? PALETTE.cyan : PALETTE.magenta, 1.4), at(s * 5.6, 1.8, -1.6));
      // Studio cameras.
      b.cylinder(0.06, 0.32, 1.3, 6, dark, at(s * 3.4, 0.65, 4.4));
      b.box(0.32, 0.36, 0.7, dark, at(s * 3.4, 1.48, 4.3, s * 0.65));
    }
  } else if (room === 'garage') {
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
  } else if (room === 'control') {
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
  } else {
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
