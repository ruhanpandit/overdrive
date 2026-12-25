import { Color } from 'three';
import type { ThemeId } from '../data/tracks';

export const PALETTE = {
  cyan: 0x19f0f0, magenta: 0xf000f0, windowPink: 0xf08cf0, windowBlue: 0xc8f5ff, amber: 0xffb43c,
  violet: 0x6a3fa8, indigo: 0x2a1f8a, black: 0x07060d, white: 0xffffff, red: 0xff2030,
};

export interface Theme {
  /** Fog and horizon share one colour so the far plane disappears. */
  fog: Color; fogDensity: number;
  skyMid: Color; skyTop: Color; stars: number;
  sun: { color: Color; intensity: number; dir: [number, number, number]; disc: number };
  hemi: { sky: Color; ground: Color; intensity: number };
  env: number;
  ground: Color; groundGlow: number;
  strip: Color; railL: Color; railR: Color;
  road: Color;
  /** How strongly the road mirrors light, 0 to 1. */
  wet: number;
  wall: number;
  /** What lies beyond the road. `clouds` and `void` leave the road hanging in the air. */
  floor: 'land' | 'water' | 'clouds' | 'void';
  /** Hills and mountains, 0 to 1. Also gives the ground flat facets. */
  relief: number;
  /** Faint grid on the ground. */
  grid: number;
  /** Brightness of window shapes in reflections. */
  panels: number;
  /** Overall brightness, 1 if left out. */
  exposure?: number;
  aurora?: number;
  /** Direction and angular size (radians) of a planet. */
  planet?: { dir: [number, number, number]; size: number };
}

const c = (hex: number, k = 1) => new Color(hex).multiplyScalar(k);

export const THEMES: Record<ThemeId, Theme> = {
  city: {
    fog: c(0x6a3fa8, 0.36), fogDensity: 0.0044, skyMid: c(0x2a1f8a, 0.3), skyTop: c(0x0a0720), stars: 0.5,
    sun: { color: c(0xb9a4ff), intensity: 0.9, dir: [-0.5, 0.8, 0.35], disc: 0 },
    hemi: { sky: c(0x8a6cff), ground: c(0xff5fc0, 0.5), intensity: 0.55 }, env: 0.75,
    ground: c(0x0a0814), groundGlow: 0.05,
    strip: c(0xff9420), railL: c(PALETTE.magenta), railR: c(PALETTE.magenta), road: c(0x0b0a12), wet: 1, wall: 0x16131f, floor: 'land', relief: 0, grid: 0.05, panels: 1,
  },
  desert: {
    exposure: 0.69, fog: c(0xd9583f, 0.5), fogDensity: 0.0021, skyMid: c(0x8c2f7a, 0.55), skyTop: c(0x1c1250), stars: 0.25,
    sun: { color: c(0xffa060), intensity: 2.6, dir: [0.35, 0.22, 0.9], disc: 1 },
    hemi: { sky: c(0xb06cd8), ground: c(0x8a3c28), intensity: 1.1 }, env: 0.8,
    ground: c(0x7a3a30), groundGlow: 0.05,
    strip: c(0xff9420), railL: c(PALETTE.cyan), railR: c(PALETTE.magenta), road: c(0x15101a), wet: 0.12, wall: 0x3a2430, floor: 'land', relief: 1, grid: 0, panels: 0.25,
  },
  stadium: {
    fog: c(0x2a1f8a, 0.4), fogDensity: 0.0024, skyMid: c(0x140f45, 0.5), skyTop: c(0x05040e), stars: 0.8,
    sun: { color: c(0xdfe8ff), intensity: 2.0, dir: [0.4, 0.85, -0.2], disc: 0 },
    hemi: { sky: c(0x9fb0ff), ground: c(0x30307a), intensity: 1.0 }, env: 1,
    ground: c(0x0a1420), groundGlow: 0.09,
    strip: c(PALETTE.cyan), railL: c(PALETTE.cyan), railR: c(PALETTE.magenta), road: c(0x12121a), wet: 1, wall: 0x16131f, floor: 'land', relief: 0, grid: 0, panels: 1,
  },
  harbor: {
    exposure: 0.9, fog: c(0x0f5f78, 0.42), fogDensity: 0.0034, skyMid: c(0x123a6a, 0.45), skyTop: c(0x050a18), stars: 0.4,
    sun: { color: c(0xa8d8ff), intensity: 1.3, dir: [-0.6, 0.7, -0.3], disc: 0 },
    hemi: { sky: c(0x5fb4e0), ground: c(0xffa040, 0.45), intensity: 0.8 }, env: 0.8,
    ground: c(0x10181f), groundGlow: 0.07,
    strip: c(PALETTE.amber), railL: c(PALETTE.cyan), railR: c(0xff7a20), road: c(0x0b0f14), wet: 1, wall: 0x141b22, floor: 'water', relief: 0, grid: 0, panels: 0.8,
  },
  sky: {
    exposure: 0.66, fog: c(0xe08ab8, 0.55), fogDensity: 0.0015, skyMid: c(0x7a5cd0, 0.6), skyTop: c(0x1c2470), stars: 0.35,
    sun: { color: c(0xffc890), intensity: 2.4, dir: [0.75, 0.24, 0.55], disc: 1 },
    hemi: { sky: c(0xa8a0ff), ground: c(0xff9ac0), intensity: 1.0 }, env: 0.85,
    ground: c(0xb89ad0), groundGlow: 0,
    strip: c(PALETTE.cyan), railL: c(PALETTE.magenta), railR: c(PALETTE.cyan), road: c(0x14121e), wet: 0.5, wall: 0x3a3358, floor: 'clouds', relief: 0, grid: 0, panels: 0.4,
  },
  garden: {
    fog: c(0x175a58, 0.24), fogDensity: 0.0036, skyMid: c(0x2a2a80, 0.4), skyTop: c(0x080a20), stars: 0.7,
    sun: { color: c(0xb8ffe0), intensity: 1.2, dir: [0.4, 0.8, 0.3], disc: 0 },
    hemi: { sky: c(0x70e0c0), ground: c(0xa050d0, 0.6), intensity: 0.95 }, env: 0.7,
    ground: c(0x0e2a22), groundGlow: 0.035,
    strip: c(0x2fe08c, 0.55), railL: c(0xa050ff, 0.85), railR: c(0x2fe08c, 0.6), road: c(0x0c0f14), wet: 0.8, wall: 0x14241f, floor: 'land', relief: 0, grid: 0, panels: 0.6,
  },
  polar: {
    exposure: 0.64, fog: c(0x3a78b0, 0.42), fogDensity: 0.0024, skyMid: c(0x12306a, 0.6), skyTop: c(0x050a22), stars: 0.9,
    sun: { color: c(0xb8e4ff), intensity: 1.6, dir: [-0.5, 0.6, 0.5], disc: 0 },
    hemi: { sky: c(0x80c0ff), ground: c(0x4060b0), intensity: 1.0 }, env: 0.8,
    ground: c(0x7f9cc4), groundGlow: 0.05,
    strip: c(0x5ff0ff), railL: c(0x5ff0ff), railR: c(0xff3a58), road: c(0x10151f), wet: 0.7, wall: 0x2c3a52, floor: 'land', relief: 0.8, grid: 0, panels: 0.3, aurora: 1,
  },
  reactor: {
    exposure: 0.86, fog: c(0x6a1c14, 0.17), fogDensity: 0.0046, skyMid: c(0x2a0c08, 0.6), skyTop: c(0x060304), stars: 0,
    sun: { color: c(0xffb080), intensity: 0.9, dir: [0.3, 0.9, 0.2], disc: 0 },
    hemi: { sky: c(0xd0a8a0), ground: c(0xff5020, 0.5), intensity: 0.7 }, env: 0.7,
    ground: c(0x140d0c), groundGlow: 0.05,
    strip: c(0xff7a1c, 0.75), railL: c(0xff4a14, 0.8), railR: c(0xffa848, 0.6), road: c(0x0f0b0b), wet: 1, wall: 0x1f1413, floor: 'land', relief: 0, grid: 0.12, panels: 0.35,
  },
  orbit: {
    exposure: 0.88, fog: c(0x0a0c20, 0.6), fogDensity: 0.0005, skyMid: c(0x080a1c, 0.8), skyTop: c(0x030308), stars: 1.6,
    sun: { color: c(0xffffff), intensity: 2.6, dir: [0.6, 0.55, -0.45], disc: 0 },
    hemi: { sky: c(0x8aa8ff), ground: c(0x3050c0), intensity: 0.8 }, env: 1,
    ground: c(0x000000), groundGlow: 0,
    strip: c(0xb8ccff, 0.55), railL: c(PALETTE.cyan, 0.8), railR: c(0xff9a30, 0.55), road: c(0x10121a), wet: 0.7, wall: 0x2a3046, floor: 'void', relief: 0, grid: 0, panels: 0.7,
    planet: { dir: [-0.62, 0.2, 0.75], size: 0.5 },
  },
};
