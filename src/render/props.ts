import { Group, Mesh } from 'three';
import type { Prop } from '../data/scenes';
import { PALETTE } from './palette';
import { sign } from './sets';
import { at, Builder, type Finish, type SurfaceMaterial } from './surface';

/** Where each prop stands unless a shot says otherwise: metres to the actors' right, toward the camera, and turned by. */
export const PROP_AT: Partial<Record<Prop, [side: number, along: number, turn: number]>> = {
  pegs: [0, -1.35, 0], board: [0, -5, 0], patch: [0, 0, 0], console: [0, -0.62, 0], bench: [0, -1.4, 0], table: [0, 0, 0], hedge: [0, -1.9, 0], adverts: [0, -7.9, 0], screen: [0, -7.9, 0], door: [0, -2, 0],
};
const STEEL: Finish = { color: 0x8b879c, metal: 0.5, rough: 0.4 }, WOOD: Finish = { color: 0x9a6c40, rough: 0.85 }, DARK: Finish = { color: 0x1b1824, rough: 0.7 }, PAPER: Finish = { color: 0xf5f2ff, rough: 0.9, glow: 0.12 };

/** Builds one prop with its base on the ground, facing +Z. `moves` runs with the seconds since it was set off, or below 0 before that. */
export function buildProp(name: Prop, variant: string | undefined, surface: SurfaceMaterial): Group {
  const g = new Group(), b = new Builder(), glow = (color: number, k = 2): Finish => ({ color, glow: k });
  const text = (t: string, w: number, h: number, x: number, y: number, z: number, color = '#1b1824', back: string | null = '#e9e0c0', k = 0.9, ry = 0) => { const m = sign(t, w, h, color, back, k); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  const moving = (make: (m: Builder) => void): Mesh => { const mb = new Builder(); make(mb); const m = new Mesh(mb.build(), surface); m.castShadow = true; g.add(m); return m; };
  switch (name) {
    case 'pegs': {
      // A panel with three coat pegs, a name on tape over each, and a shelf with an old handset on it.
      b.box(3.4, 2.5, 0.1, { color: 0x3a4660, rough: 0.8 }, at(0, 1.25, -0.06));
      b.box(3.4, 0.05, 0.03, STEEL, at(0, 1.42, 0.01)); b.box(1.7, 0.04, 0.24, WOOD, at(0.25, 1.88, 0.11));
      [['VEGA', 0.95], ['DELL', 0], [variant === 'tbc' ? 'T.B.C.' : 'SABLE', -0.95]].forEach(([t, x], i) => {
        text(t as string, 0.5, 0.12, x as number, 1.56, 0.012); b.box(0.04, 0.04, 0.13, STEEL, at(x as number, 1.42, 0.07));
        if (i === 0) { b.box(0.34, 0.62, 0.12, { color: 0x2c2838, rough: 0.9 }, at(x as number, 1.08, 0.1)); b.box(0.03, 0.5, 0.125, glow(0x59ff3c, 0.9), at((x as number) - 0.11, 1.08, 0.1)); }
        if (i === 2 && variant === 'tbc') for (const s of [-1, 1]) b.box(0.08, 0.17, 0.05, { color: 0x19c0c8, rough: 0.8 }, at((x as number) + s * 0.05, 1.32, 0.1, 0, 0, s * 0.12));
      });
      const on = variant === 'lit';
      b.box(0.17, 0.3, 0.09, { color: 0x4a4a3a, rough: 0.7 }, at(0.5, 2.05, 0.12)); b.cylinder(0.012, 0.014, 0.3, 5, DARK, at(0.44, 2.33, 0.12)); b.box(0.1, 0.05, 0.01, on ? glow(0xffb43c, 2.4) : DARK, at(0.5, 2.14, 0.17));
      for (let i = 0; i < 4; i++) b.box(0.1, 0.01, 0.01, DARK, at(0.5, 2.06 - i * 0.025, 0.168)); b.cylinder(0.02, 0.02, 0.012, 7, on ? glow(0xff3a2c, 4) : DARK, at(0.545, 2.185, 0.168, 0, Math.PI / 2));
      b.box(0.3, 0.2, 0.18, { color: 0xb01030 }, at(-0.3, 2, 0.12)); b.cylinder(0.06, 0.06, 0.16, 8, { color: 0x0d6e8c }, at(-0.02, 1.98, 0.12));
      break;
    }
    case 'board': {
      // The lap record board, with a clean patch in the third row, or T.B.C. in it with the wrong size of B.
      for (const s of [-1, 1]) b.box(0.18, 4.6, 0.18, STEEL, at(s * 2.2, 2.3, -0.12));
      b.box(4.9, 3.9, 0.14, { color: 0x14202c, rough: 0.8 }, at(0, 2.85, -0.05)); b.box(4.94, 0.06, 0.18, glow(PALETTE.cyan, 1.2), at(0, 4.82, -0.05));
      text('LAP RECORDS', 2.4, 0.3, 0, 4.58, 0.03, '#ffc766', null, 1);
      [['ONYX', '30.9'], ['ONYX', '31.1'], ['', ''], ['ADAIR', '31.6'], ['ONYX', '31.7'], ['HALO', '31.9'], ['PRISM', '32.0'], ['BRANDT', '32.4'], ['VEGA', '32.5'], ['KESTREL', '33.8']].forEach(([n, t], i) => {
        const y = 4.2 - i * 0.345;
        if (!n && variant !== 'tbc') { b.box(4.3, 0.27, 0.02, { color: 0x4a6278, rough: 0.6 }, at(0, y, 0.03)); return; }
        const row = (x: string, at0: number, k = 0.24) => text(x, x.length * k * 0.62, k, at0, y, 0.035, '#eceaf6', null, 0.95);
        row(String(i + 1), -2.1, 0.22);
        if (n) { row(n, -1.75 + n.length * 0.075); row(t!, 1.8); } else { row('T.', -1.6); row('B', -1.36, 0.33); row('.C.', -1.12); row('31.1', 1.8); }
      });
      break;
    }
    case 'patch': b.box(3.6, 0.012, 3.6, { color: 0x09080c, rough: 0.7 }, at(0, 0.012, 0)); break;
    case 'barrier': for (let i = 0; i < 3; i++) { b.box(1.9, 0.75, 0.32, { color: i % 2 ? 0xeceaf6 : 0xc8102e, rough: 0.7 }, at((i - 1) * 1.95, 0.38, 0)); b.box(1.9, 0.08, 0.36, DARK, at((i - 1) * 1.95, 0.04, 0)); } break;
    case 'jar': b.cylinder(0.07, 0.07, 0.17, 8, { color: 0xbfe0ee, rough: 0.15, glow: 0.1 }, at(0, 0.085, 0)); for (let i = 0; i < 7; i++) { const a = i * 0.9; b.box(0.01, 0.26, 0.01, { color: 0x3a8a4a }, at(Math.cos(a) * 0.04, 0.26, Math.sin(a) * 0.04, 0, 0, Math.cos(a) * -0.3)); b.cylinder(0.05, 0.035, 0.05, 6, { color: [0xff5a8a, 0xffd05a, 0xf5f2ff][i % 3]!, glow: 0.25 }, at(Math.cos(a) * 0.09, 0.39 + (i % 3) * 0.03, Math.sin(a) * 0.09)); } break;
    case 'sign': b.box(1.5, 0.52, 0.1, DARK, at(0, 1.35, 0)); for (const s of [-1, 1]) b.box(0.06, 1.1, 0.06, STEEL, at(s * 0.6, 0.55, 0)); text('T.B.C.', 1.36, 0.42, 0, 1.35, 0.06, '#19f0f0', '#0a0a14', 1.7); break;
    case 'console': {
      b.box(3.4, 0.86, 0.62, { color: 0x2a2636, rough: 0.6 }, at(0, 0.43, 0)); b.box(3.4, 0.06, 0.7, { color: 0x3a3448, rough: 0.5 }, at(0, 0.88, 0));
      const front = variant === 'front';
      for (let i = 0; i < 30; i++) b.box(0.06, 0.03, 0.05, glow([0xc8102e, PALETTE.cyan, 0xffb43c, 0x59ff3c][i % 4]!, 1.3), at(-1.55 + (i % 15) * 0.22, 0.92, (i < 15 ? -0.18 : 0.02)));
      if (front) break;
      if (variant) {
        // The big screen, with whatever is on air.
        b.box(3.1, 1.75, 0.08, DARK, at(0, 2.05, -0.5)); b.box(2.96, 1.61, 0.04, glow(variant === 'sable' ? 0x3a2458 : 0x15264a, 0.8), at(0, 2.05, -0.46));
        if (variant === 'big') for (const [x, c] of [[-0.45, 0xeceaf6], [0.5, 0x7a34f0]] as const) { b.box(0.62, 0.2, 0.03, glow(c, 1), at(x, 1.8, -0.43)); b.box(0.36, 0.14, 0.03, glow(c, 0.7), at(x, 1.95, -0.43)); for (const s of [-1, 1]) { b.cylinder(0.08, 0.08, 0.03, 8, DARK, at(x + s * 0.2, 1.7, -0.42, 0, Math.PI / 2)); b.box(0.09, 0.04, 0.03, glow(0xfff2c8, 2.6), at(x + s * 0.22, 1.84, -0.41)); } }
        else for (const [x, c, hair] of [[-0.35, 0x565069, 0xd9d6e4], [0.35, 0xc8102e, 0xf2eee4]] as const) { b.box(0.6, 0.7, 0.03, glow(c, 0.8), at(x, 1.6, -0.43)); b.box(0.36, 0.42, 0.03, glow(x < 0 ? 0xb07a58 : 0x9a6242, 0.9), at(x * 0.8, 2.12, -0.42)); b.box(0.42, 0.16, 0.03, glow(hair, 0.9), at(x * 0.8, 2.38, -0.41)); }
      }
      break;
    }
    case 'chair': b.box(0.5, 0.08, 0.5, DARK, at(0, 0.44, 0)); b.box(0.48, 0.62, 0.07, DARK, at(0, 0.85, -0.25)); b.cylinder(0.04, 0.04, 0.36, 6, STEEL, at(0, 0.22, 0)); for (let i = 0; i < 4; i++) b.box(0.05, 0.05, 0.3, STEEL, at(Math.sin(i * 1.57) * 0.14, 0.04, Math.cos(i * 1.57) * 0.14, i * 1.57)); break;
    case 'door':
      // Just the frame to look in through, or a doorway with light behind it.
      if (variant === 'frame') { for (const s of [-1, 1]) b.box(1.5, 3.2, 0.12, { color: 0x15141c, rough: 0.95 }, at(s * 2.0, 1.6, 0)); b.box(5.5, 0.9, 0.12, { color: 0x15141c, rough: 0.95 }, at(0, 2.75, 0)); for (const s of [-1, 1]) b.box(0.08, 2.3, 0.16, { color: 0xffb43c, rough: 0.8 }, at(s * 1.26, 1.15, 0)); break; }
      b.box(1.5, 2.45, 0.05, { color: 0x6a7ab0, glow: 0.35 }, at(0, 1.22, -0.05)); for (const s of [-1, 1]) b.box(0.12, 2.5, 0.16, STEEL, at(s * 0.8, 1.25, 0)); b.box(1.72, 0.12, 0.16, STEEL, at(0, 2.52, 0)); break;
    case 'pizza': b.box(1.7, 0.06, 0.85, WOOD, at(0, 0.8, 0)); for (const x of [-0.75, 0.75]) b.box(0.07, 0.8, 0.7, STEEL, at(x, 0.4, 0)); b.box(0.66, 0.02, 0.6, { color: 0xc49a66, rough: 0.95 }, at(0, 0.842, 0, 0.1)); for (let i = 0; i < 4; i++) b.box(i % 2 ? 0.5 : 0.02, 0.004, i % 2 ? 0.02 : 0.45, DARK, at(-0.12 + i * 0.07, 0.855, (i - 1.5) * 0.09, 0.1)); for (let i = 0; i < 8; i++) b.cylinder(0.022, 0.026, 0.014, 9, { color: [0xc8102e, 0xffb43c, 0x19c0c8][i % 3]!, metal: 0.3, rough: 0.4 }, at(-0.24 + (i % 4) * 0.15, 0.862, -0.13 + Math.floor(i / 4) * 0.26)); break;
    case 'bench': b.box(3, 0.08, 0.7, WOOD, at(0, 0.92, 0)); for (const x of [-1.35, 1.35]) b.box(0.1, 0.9, 0.6, STEEL, at(x, 0.45, 0)); b.box(2.9, 1, 0.05, { color: 0x3a4660 }, at(0, 1.55, -0.34)); for (let i = 0; i < 9; i++) b.box(0.05, 0.22 + (i % 3) * 0.1, 0.03, i % 2 ? STEEL : { color: 0xb01030 }, at(-1.2 + i * 0.3, 1.55, -0.3)); for (let i = 0; i < 5; i++) b.box(0.05, 0.03, 0.3, STEEL, at(0.2 + i * 0.16, 0.975, 0.05, (i - 2) * 0.12)); break;
    case 'hedge': for (let i = 0; i < 60; i++) { const x = ((i * 0.618) % 1) * 7 - 3.5; b.box(0.42, 0.3, 0.34, { color: [0x2b7a48, 0x3f9a58, 0x226040][i % 3]!, rough: 0.95 }, at(x, 0.15 + ((i * 0.37) % 1) * 1.02, (((i * 0.77) % 1) - 0.5) * 0.4, i, i * 0.7)); } break;
    case 'hut': b.box(3, 2.5, 2.2, { color: 0xb8c4b0, rough: 0.8 }, at(0, 1.25, -1.1)); b.box(3.4, 0.16, 2.7, { color: 0x3a5a48 }, at(0, 2.58, -1.05)); b.box(0.85, 1.95, 0.05, { color: 0x5a3426 }, at(-0.75, 0.98, 0.02)); b.box(0.9, 0.7, 0.05, glow(0xffe2a0, 1.1), at(0.7, 1.5, 0.02)); text('TIMING', 1.1, 0.26, 0, 2.25, 0.03, '#ffffff', '#1b3a2a', 0.9); break;
    case 'drum': b.cylinder(0.32, 0.32, 0.86, 12, { color: 0x2f5a8a, rough: 0.6 }, at(0, 0.43, 0)); for (const y of [0.28, 0.58]) b.cylinder(0.335, 0.335, 0.03, 12, STEEL, at(0, y, 0)); b.box(0.4, 0.02, 0.28, DARK, at(0, 0.88, 0)); b.box(0.4, 0.27, 0.02, DARK, at(0, 1.0, 0.16, 0, 0.3)); b.box(0.12, 0.06, 0.005, glow(0x19f0f0, 1), at(0, 1.0, 0.175, 0, 0.3)); break;
    case 'crate': b.box(0.6, 0.44, 0.46, WOOD, at(0, 0.23, 0)); for (const y of [0.06, 0.4]) b.box(0.63, 0.06, 0.49, { color: 0x7a5230 }, at(0, y, 0)); break;
    case 'straw': b.box(1.4, 0.06, 1.05, { color: 0x7a5230 }, at(0, 0.05, 0)); for (const s of [-1, 1]) { b.box(1.4, 0.62, 0.05, WOOD, at(0, 0.33, s * 0.52)); b.box(0.05, 0.62, 1.05, WOOD, at(s * 0.7, 0.33, 0)); } for (let i = 0; i < 90; i++) b.box(0.3, 0.014, 0.018, { color: i % 2 ? 0xe8c870 : 0xcaa448, rough: 1 }, at((((i * 0.618) % 1) - 0.5) * 1.15, 0.4 + ((i * 0.37) % 1) * 0.12, (((i * 0.77) % 1) - 0.5) * 0.85, i * 1.7, 0, Math.sin(i) * 0.25)); b.box(0.3, 0.012, 0.19, PAPER, at(0.05, 0.56, 0.05, 0.25, 0.12)); b.cylinder(0.02, 0.02, 0.014, 8, { color: 0xc8102e }, at(0.05, 0.57, 0.05, 0, 0.12)); break;
    case 'paper': {
      // Something to read, held up to the lens.
      const card = variant !== 'form', w = card ? 0.42 : 0.3, h = card ? 0.26 : 0.38;
      b.box(w, h, 0.004, { color: card ? 0xe8dcc0 : 0xe9dfc4, rough: 1, glow: 0.42 }, at(0, 1.43, 0)); b.box(0.09, 0.1, 0.06, { color: 0x9a6242, rough: 0.8 }, at(w / 2, 1.34, -0.01, 0, 0, 0.3));
      const ink = (t: string, tw: number, th: number, x: number, y: number) => text(t, tw, th, x, y, 0.004, '#2a2430', null, 1);
      if (card) { ink('SABLE HAS DIED', 0.3, 0.05, 0, 1.49); ink('READ SLOWLY. PAUSE.', 0.24, 0.026, 0, 1.425); ink('PRINTED 9:06 PM', 0.15, 0.026, -0.12, 1.325); b.box(0.002, h, 0.002, { color: 0x9a8a70 }, at(0.02, 1.43, 0.003)); b.box(w, 0.002, 0.002, { color: 0x9a8a70 }, at(0, 1.44, 0.003)); }
      else { ink('ENTRY FORM', 0.2, 0.034, 0, 1.58); ink('NAME', 0.055, 0.02, -0.1, 1.5); text('T.B.C.', 0.13, 0.05, 0.03, 1.5, 0.004, '#1c3a8a', null, 1); for (let i = 0; i < 4; i++) b.box(0.22, 0.002, 0.002, DARK, at(0, 1.45 - i * 0.035, 0.003)); b.cylinder(0.036, 0.036, 0.003, 12, { color: 0xb8505a }, at(0.07, 1.29, 0.003, 0, Math.PI / 2)); }
      break;
    }
    case 'gap': case 'span': {
      // The left side of the bridge: whole until it goes, or already gone with tape across.
      const slab = (m: Builder) => { m.box(5.5, 0.6, 11, { color: 0x3a3a50, rough: 0.8 }, at(0, -0.1, 0)); for (let i = 0; i < 5; i++) m.box(0.2, 1.7, 0.2, STEEL, at(2.5, 0.9, -5 + i * 2.5)); m.box(0.12, 0.12, 11, glow(PALETTE.magenta, 1.6), at(2.5, 1.8, 0)); };
      if (name === 'span') { const m = moving(slab); g.userData.moves = (t: number) => { const f = Math.max(0, t); m.rotation.z = -Math.min(1.5, f * f * 0.12); m.position.set(f * f * 0.55, -2.6 * Math.max(0, f - 0.5) ** 2, 0); }; break; }
      for (let i = 0; i < 7; i++) b.box(0.5 + (i % 3) * 0.5, 0.4, 1.7, { color: 0x3a3a50, rough: 0.9 }, at(-2.6 + ((i * 0.6) % 1), 0, -5 + i * 1.7, i * 0.5)); for (const z of [-5.5, 5.5]) b.box(0.12, 1.2, 0.12, { color: 0xffb43c }, at(-2.6, 0.6, z)); for (let i = 0; i < 20; i++) b.box(0.03, 0.11, 0.55, { color: i % 2 ? 0xffb43c : 0x15131c, glow: i % 2 ? 0.5 : 0 }, at(-2.6, 1 - Math.sin((i / 19) * Math.PI) * 0.14, -5.2 + i * 0.55));
      break;
    }
    case 'sled': b.box(0.6, 0.08, 1.15, { color: 0xff5a4a, rough: 0.5 }, at(0, 0.1, 0)); for (const s of [-1, 1]) b.box(0.05, 0.16, 1.15, { color: 0xff5a4a }, at(s * 0.3, 0.16, 0)); for (let i = 0; i < 6; i++) b.cylinder(0.1, 0.1, 0.36, 9, { color: 0x8b8f9c, metal: 0.3, rough: 0.5 }, at(-0.13 + (i % 2) * 0.26, 0.33, -0.36 + Math.floor(i / 2) * 0.3)); b.box(0.62, 0.05, 0.8, { color: 0x5aa0d8, rough: 1 }, at(0, 0.4, -0.12)); b.box(0.02, 0.02, 1.3, { color: 0xd8c8a0 }, at(0, 0.5, 1.1, 0, -0.5)); break;
    case 'post': {
      b.cylinder(0.05, 0.06, 1.25, 6, { color: 0xc8102e }, at(0, 0.62, 0)); b.cylinder(0.055, 0.055, 0.2, 6, { color: 0xf5f2ff }, at(0, 1.05, 0));
      const bird = moving((m) => { m.box(0.09, 0.09, 0.15, { color: 0x3a4a6a }, at(0, 0.06, 0, 0, -0.25)); m.box(0.07, 0.07, 0.07, { color: 0x2b3350 }, at(0, 0.13, 0.08)); m.box(0.02, 0.018, 0.04, { color: 0xffb43c }, at(0, 0.13, 0.13)); m.box(0.05, 0.012, 0.1, { color: 0x2b3350 }, at(0, 0.05, -0.12)); for (const s of [-1, 1]) m.box(0.012, 0.05, 0.12, { color: 0x4a5c82 }, at(s * 0.05, 0.07, -0.01)); });
      bird.position.y = 1.25; bird.rotation.y = 0.7;
      g.userData.moves = (t: number) => { const f = Math.max(0, t); bird.position.set(f * 2.6, 1.25 + f * 2.2, f * 0.6); bird.rotation.z = f > 0 ? Math.sin(f * 40) * 0.5 : 0; };
      break;
    }
    case 'sheets': for (const [t, x] of [['T.B.C.', 2.2], ['VEGA', -2.2]] as const) { text(t, 2.2, 1.2, x, 2.1, 0, '#b01030', '#e9e4da', 0.85); for (const s of [-1, 1]) b.box(0.05, 2.8, 0.05, WOOD, at(x + s * 1.1, 1.4, -0.03)); } break;
    case 'table': {
      b.box(1.9, 0.06, 1.1, { color: 0xc4cadb, rough: 0.6 }, at(0, 0.8, 0)); for (const x of [-0.8, 0.8]) b.box(0.08, 0.8, 0.9, STEEL, at(x, 0.4, 0));
      if (variant === 'note') b.box(0.24, 0.006, 0.32, PAPER, at(0, 0.834, 0.05, 0.08));
      b.box(0.34, 0.012, 0.24, { color: 0xeceaf6 }, at(-0.5, 0.836, 0.1, 0.2)); for (const [x, z, c, h] of [[-0.1, -0.2, 0xe8b820, 0.17], [0.16, -0.05, 0xc8202e, 0.18], [0.42, 0.14, 0xf5f2ff, 0.09], [0.52, -0.16, 0x2b2430, 0.1], [-0.36, -0.28, 0x4a9a4a, 0.14]] as const) { b.cylinder(0.026, 0.036, h, 7, { color: c, rough: 0.5 }, at(x, 0.83 + h / 2, z)); b.cylinder(0.012, 0.02, 0.03, 6, { color: c }, at(x, 0.845 + h, z)); }
      for (let i = 0; i < 9; i++) b.box(0.09, 0.012, 0.014, { color: 0xe8c890 }, at(-0.24 + i * 0.085, 0.838, 0.3 + Math.sin(i) * 0.05, i)); b.box(0.14, 0.05, 0.1, { color: 0xe8c890 }, at(0.72, 0.86, 0.3, 0.4));
      break;
    }
    case 'arch': for (const s of [-1, 1]) b.box(0.5, 5.2, 0.6, { color: 0xeceaf6, rough: 0.4 }, at(s * 1.9, 2.6, -0.5)); b.box(4.3, 0.55, 0.6, { color: 0xeceaf6, rough: 0.4 }, at(0, 5.3, -0.5)); b.box(3.4, 0.08, 0.3, glow(PALETTE.cyan, 0.7), at(0, 5, -0.6)); b.cylinder(0.1, 0.1, 0.34, 9, { color: 0x8b8f9c }, at(0.28, 4.86, -0.12)); b.box(0.05, 0.05, 0.03, glow(0xc8102e, 4), at(0.28, 4.9, 0)); b.box(0.015, 1.4, 0.015, { color: 0xffb43c }, at(-0.35, 4.4, -0.3, 0, 0, 0.2)); break;
    case 'trophy': {
      if (variant === 'plate') { b.box(0.62, 0.42, 0.03, { color: 0xe9bd55, rough: 0.6, glow: 0.5 }, at(0, 1.02, 0)); ['ONYX', 'ONYX  ?', 'ONYX  ?', 'ONYX  ?', 'T.B.C.'].forEach((t, i) => text(t, i ? (i < 4 ? 0.2 : 0.2) : 0.14, 0.055, i && i < 4 ? 0.025 : 0, 1.17 - i * 0.075, 0.017, '#1d1204', null, 1)); break; }
      b.box(0.5, 0.62, 0.5, { color: 0x2a2146, rough: 0.5 }, at(0, 0.31, 0)); b.box(0.24, 0.1, 0.24, DARK, at(0, 0.67, 0)); b.cylinder(0.16, 0.05, 0.3, 8, { color: 0xffc84a, metal: 0.5, rough: 0.3, glow: 0.15 }, at(0, 0.88, 0)); for (const s of [-1, 1]) b.box(0.03, 0.18, 0.03, { color: 0xffc84a, metal: 0.5, rough: 0.3, glow: 0.15 }, at(s * 0.19, 0.9, 0, 0, 0, s * 0.3));
      break;
    }
    case 'button': b.box(1.2, 0.08, 0.7, { color: 0x3a3448, rough: 0.5 }, at(0, 0.84, 0)); b.box(0.17, 0.03, 0.17, { color: 0x6a6678, rough: 0.5 }, at(0, 0.89, 0)); b.box(0.1, 0.03, 0.1, { color: 0xc4c0d4, rough: 0.6 }, at(0, 0.915, 0)); for (let i = 0; i < 6; i++) b.box(0.07, 0.03, 0.05, glow([PALETTE.cyan, 0xffb43c, 0x59ff3c][i % 3]!, 0.9), at(-0.48 + (i > 2 ? 0.55 : 0) + (i % 3) * 0.12, 0.89, -0.2)); { const hand = moving((m) => { m.box(0.075, 0.1, 0.09, { color: 0xe4c4ae, rough: 0.8 }, at(0, 0.1, -0.02)); m.box(0.028, 0.11, 0.03, { color: 0xe4c4ae, rough: 0.8 }, at(0, 0.03, 0.025)); m.box(0.13, 0.13, 0.6, { color: 0x15131c, rough: 0.85 }, at(0, 0.22, -0.32, 0, 0.35)); m.box(0.1, 0.1, 0.06, { color: 0xe8e4f0 }, at(0, 0.13, -0.08, 0, 0.35)); }); g.userData.moves = (_: number, age: number) => { hand.position.y = 0.93 + Math.max(0, 0.32 - age * 0.55) + Math.max(0, Math.min(0.3, age - 1.3)) * 0.9; }; } break;
    case 'chairs': for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { b.box(0.46, 0.04, 0.44, { color: 0x4a4668 }, at(k * 0.75, 0.42 + i * 0.13, 0)); b.box(0.46, 0.4, 0.04, { color: 0x4a4668 }, at(k * 0.75, 0.66 + i * 0.13, -0.22)); if (!i) for (const s of [-1, 1]) b.box(0.04, 0.42, 0.4, STEEL, at(k * 0.75 + s * 0.2, 0.21, 0)); } break;
    case 'dog': b.box(0.34, 0.27, 0.03, WOOD, at(0, 1.06, 0, 0, -0.15)); b.box(0.29, 0.22, 0.03, glow(0x9ad0e8, 0.6), at(0, 1.06, 0.008, 0, -0.15)); b.box(0.13, 0.08, 0.02, { color: 0x7a4a28 }, at(0, 1.02, 0.03)); b.box(0.08, 0.08, 0.02, { color: 0x8a5a32 }, at(0.065, 1.075, 0.034)); for (const s of [-1, 1]) { b.box(0.02, 0.05, 0.02, { color: 0x5a3418 }, at(0.065 + s * 0.045, 1.08, 0.038)); b.box(0.02, 0.05, 0.02, { color: 0x7a4a28 }, at(s * 0.045, 0.97, 0.03)); } b.box(0.018, 0.014, 0.01, DARK, at(0.075, 1.065, 0.05)); break;
    case 'cookies': b.box(0.8, 0.05, 0.6, DARK, at(0, 0.78, 0)); b.cylinder(0.03, 0.03, 0.76, 6, STEEL, at(0, 0.38, 0)); b.cylinder(0.18, 0.13, 0.025, 12, { color: 0xeceaf6 }, at(0, 0.82, 0)); for (let i = 0; i < 9; i++) b.cylinder(0.045, 0.045, 0.02, 8, { color: 0xb0783c, rough: 0.9 }, at(Math.cos(i * 0.8) * 0.1, 0.845 + (i > 6 ? 0.02 : 0), Math.sin(i * 0.8) * 0.1)); break;
    case 'adverts': for (let r = 0; r < 3; r++) for (let q = 0; q < 7; q++) { const x = -5.4 + q * 1.8, y = 1.55 + r * 1.02; b.box(1.56, 0.86, 0.04, glow(0x3a1a7a, 0.6), at(x, y, 0)); b.box(0.42, 0.3, 0.03, glow(0x5a1fd0, 0.9), at(x - 0.36, y - 0.26, 0.03)); b.box(0.26, 0.32, 0.03, glow(0x7d4e36, 0.9), at(x - 0.36, y + 0.03, 0.04)); b.box(0.09, 0.14, 0.03, glow(0x8d5cff, 1), at(x - 0.36, y + 0.25, 0.05)); b.box(0.52, 0.16, 0.03, glow(0xf5f2ff, 0.8), at(x + 0.34, y + 0.08, 0.04)); b.box(0.4, 0.05, 0.03, glow(0xf000f0, 0.9), at(x + 0.28, y - 0.12, 0.04)); } break;
    case 'kerb': for (let i = 0; i < 7; i++) b.box(0.9, 0.24, 0.42, { color: i % 2 ? 0xeceaf6 : 0x2f9a6a, rough: 0.8 }, at(-2.7 + i * 0.9, 0.12, -0.1)); for (let i = 0; i < 70; i++) b.box(0.03, 0.14 + ((i * 0.37) % 1) * 0.14, 0.03, { color: i % 2 ? 0x3fae5a : 0x67d47a, glow: 0.1 }, at((((i * 0.618) % 1) - 0.5) * 6, 0.07, 0.35 + ((i * 0.77) % 1) * 0.6, i, 0.2)); break;
    case 'screen': b.box(5.4, 2.5, 0.1, DARK, at(0, 2.1, 0)); b.box(5.2, 2.3, 0.06, glow(0x123a2a, 0.7), at(0, 2.1, 0.05)); text('LONGSHOT', 2.2, 0.4, 0, 2.95, 0.1, '#59ff9c', null, 1.2); text('NEXT SEASON', 2.8, 0.42, 0, 2.3, 0.1, '#ffffff', null, 1.2); text('T.B.C.   1 to 2', 3.6, 0.62, 0, 1.55, 0.1, '#ffc766', null, 1.3); break;
    case 'calendar': b.box(1.5, 1.9, 0.05, { color: 0x3a4660 }, at(0, 1.35, -0.04)); b.box(0.95, 1.2, 0.02, PAPER, at(0, 1.45, 0)); b.box(0.95, 0.34, 0.025, { color: 0xb01030 }, at(0, 1.88, 0)); text('SPARES', 0.7, 0.2, 0, 1.88, 0.016, '#ffffff', null, 1); for (let i = 0; i < 28; i++) b.box(0.1, 0.09, 0.012, { color: 0xc4c8dc }, at(-0.38 + (i % 7) * 0.127, 1.6 - Math.floor(i / 7) * 0.13, 0.008)); text('THE MINUTE 60', 0.8, 0.16, 0, 1.0, 0.014, '#1c3a8a', null, 1); break;
    case 'strip': text("DON'T LOOK BACK", 0.5, 0.08, 0.6, 1.17, 0.12, '#1b1824', '#e4d6a8', 0.95, -Math.PI / 2); break;
    case 'fireworks': for (let i = 0; i < 12; i++) { b.cylinder(0.1, 0.1, 0.6, 7, { color: [0xc8102e, 0xffb43c, 0x19c0c8][i % 3]!, rough: 0.6 }, at(5.6, 0.3, -11 + i * 2)); b.box(0.03, 0.03, 2, DARK, at(5.6, 0.62, -10 + i * 2)); } break;
  }
  if (!b.empty) { const m = new Mesh(b.build(), surface); m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}
