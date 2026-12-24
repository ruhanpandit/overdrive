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
}

const c = (hex: number, k = 1) => new Color(hex).multiplyScalar(k);

export const THEMES: Record<ThemeId, Theme> = {
  city: {
    fog: c(0x6a3fa8, 0.36), fogDensity: 0.0044, skyMid: c(0x2a1f8a, 0.3), skyTop: c(0x0a0720), stars: 0.5,
    sun: { color: c(0xb9a4ff), intensity: 0.9, dir: [-0.5, 0.8, 0.35], disc: 0 },
    hemi: { sky: c(0x8a6cff), ground: c(0xff5fc0, 0.5), intensity: 0.55 }, env: 0.75,
    ground: c(0x0a0814), groundGlow: 0.05,
    strip: c(PALETTE.amber), railL: c(PALETTE.magenta), railR: c(PALETTE.magenta), road: c(0x0b0a12),
  },
  desert: {
    fog: c(0xd9583f, 0.5), fogDensity: 0.0021, skyMid: c(0x8c2f7a, 0.55), skyTop: c(0x1c1250), stars: 0.25,
    sun: { color: c(0xffa060), intensity: 2.6, dir: [0.35, 0.22, 0.9], disc: 1 },
    hemi: { sky: c(0xb06cd8), ground: c(0x8a3c28), intensity: 1.1 }, env: 0.8,
    ground: c(0x7a3a30), groundGlow: 0.05,
    strip: c(PALETTE.amber), railL: c(PALETTE.cyan), railR: c(PALETTE.magenta), road: c(0x15101a),
  },
  stadium: {
    fog: c(0x2a1f8a, 0.4), fogDensity: 0.0024, skyMid: c(0x140f45, 0.5), skyTop: c(0x05040e), stars: 0.8,
    sun: { color: c(0xdfe8ff), intensity: 2.0, dir: [0.4, 0.85, -0.2], disc: 0 },
    hemi: { sky: c(0x9fb0ff), ground: c(0x30307a), intensity: 1.0 }, env: 1,
    ground: c(0x0a1420), groundGlow: 0.09,
    strip: c(PALETTE.cyan), railL: c(PALETTE.cyan), railR: c(PALETTE.magenta), road: c(0x12121a),
  },
};
