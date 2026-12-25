import type { Face, Hand, Pose } from '../../data/film/lang';

/** Hips down by, left thigh and shin, right thigh and shin, knees apart, bend of the back, lean to the left, and the whole body tipped over. */
export type Stance = [drop: number, thighL: number, shinL: number, thighR: number, shinR: number, apart: number, bend: number, side: number, tip: number];
const both = (drop: number, thigh: number, shin: number, apart: number, bend: number, side = 0, tip = 0): Stance => [drop, thigh, shin, thigh, shin, apart, bend, side, tip];
export const STANCES: Record<Pose, Stance> = {
  stand: both(0, 0, 0.02, 0.1, 0), tall: both(-0.01, 0, 0, 0.05, -0.05), sit: both(0.42, -1.5, 1.5, 0.12, 0.04), perch: [0.06, -1.0, 0.75, -0.75, 0.55, 0.08, 0.05, 0, 0], floor: [0.8, -1.5, 0.12, -1.42, 0.08, 0.14, -0.08, 0, 0],
  huddle: both(0.8, -2.25, 1.5, 0.2, 0.06), crouch: both(0.52, -1.95, 2.05, 0.3, 0.42), kneel: [0.46, -1.45, 1.5, 0, 1.55, 0.12, 0.12, 0, 0], lie: both(0.78, 0.02, 0.05, 0.12, 0, 0, -1.5708), prone: both(0.72, 0.02, 0.05, 0.14, -0.22, 0, 1.5708),
  drive: both(0.42, -1.35, 1.0, 0.1, -0.1), lean: both(0, -0.02, 0.02, 0.12, 0.62), bow: both(0, 0, 0.02, 0.08, 0.26), back: [0.02, -0.2, 0.05, -0.06, 0.05, 0.08, -0.13, 0, 0], hang: [0, -0.5, 0.9, -0.2, 0.5, 0.1, 0.1, 0, 0], slump: both(0.42, -1.5, 1.5, 0.16, 0.36), climb: [0, -1.1, 1.2, 0.05, 0.1, 0.1, 0.25, 0, 0],
};
/** How far the head comes down, for cameras that follow a face. */
export const DROP = (s: readonly number[]): number => (s[8]! ? 1.3 : s[0]! + (1 - Math.cos(s[6]!)) * 0.75);

/** Hand positions from the bottom of the back: outward from the body, up, and forward, in metres. */
export const REACH: Record<Hand, [out: number, up: number, front: number]> = {
  rest: [0.3, -0.06, 0.05], side: [0.27, -0.07, 0.02], down: [0.27, -0.04, 0.12], hip: [0.23, 0.09, 0.1], chest: [0.04, 0.38, 0.23], open: [0.33, 0.27, 0.32], offer: [0.1, 0.34, 0.5], high: [0.36, 0.72, 0.26], up: [0.4, 1.06, 0.1], out: [0.82, 0.52, 0.12], fold: [-0.1, 0.3, 0.24],
  mouth: [0.02, 0.72, 0.2], ear: [0.14, 0.86, 0.06], face: [0.06, 0.8, 0.2], eyes: [0.03, 0.9, 0.2], head: [0.08, 1.06, 0.06], point: [0.16, 0.54, 0.62], pointup: [0.24, 0.86, 0.48], wheel: [0.15, 0.3, 0.46], top: [0.02, 0.44, 0.46], desk: [0.22, 0.12, 0.42], knee: [0.13, 0.02, 0.4], lap: [0.05, 0.0, 0.26],
  pocket: [0.2, 0.04, 0.09], back: [0.13, -0.01, -0.17], neck: [-0.02, 0.68, 0.06], behind: [0.05, 0.02, -0.18], read: [0.07, 0.4, 0.33], show: [0.12, 0.62, 0.42], low: [0.24, -0.16, 0.25], shoulder: [-0.2, 0.55, 0.14], cross: [-0.2, 0.52, 0.16], hug: [0.1, 0.44, 0.36], strap: [0.02, 0.66, 0.16], belly: [0.03, 0.2, 0.22], near: [0.16, 0.24, 0.26], eat: [0.05, 0.6, 0.24],
};

/** Brows up, brows drawn down at the inside, eyes open, corners of the mouth, mouth open, teeth, wide mouth, chin down. */
export type Mask = [brow: number, knit: number, lids: number, smile: number, open: number, teeth: number, wide: number, chin: number];
export const MASKS: Record<Face, Mask> = {
  calm: [0, 0, 1, 0, 0, 0, 1, 0], blank: [0, 0, 0.92, 0, 0, 0, 0.95, 0], smile: [0.2, 0, 0.92, 0.7, 0, 0, 1.15, 0], grin: [0.4, 0, 0.8, 1, 0.45, 1, 1.35, 0], tv: [0.8, 0, 1.1, 1, 0.5, 1, 1.4, -0.05], frown: [-0.3, 0.6, 0.85, -0.5, 0, 0, 0.95, 0.03], worry: [0.5, -0.7, 1.1, -0.35, 0, 0, 0.9, 0.02], sad: [0.15, -0.8, 0.72, -0.7, 0, 0, 0.9, 0.1],
  cry: [0.3, -1, 0.35, -0.9, 0.2, 0, 1, 0.12], shock: [1, -0.3, 1.4, 0, 0.8, 0, 0.75, -0.05], angry: [-0.6, 1, 0.8, -0.6, 0.12, 0.6, 1.05, 0.06], tired: [-0.05, -0.35, 0.55, -0.2, 0, 0, 0.95, 0.06], squint: [-0.3, 0.3, 0.42, 0.1, 0, 0, 1, 0], tight: [-0.15, 0.3, 0.88, -0.25, 0, 0, 0.7, 0.03], shut: [0, 0, 0.06, 0, 0, 0, 1, 0.04],
  smirk: [0.3, 0.15, 0.82, 0.45, 0, 0, 1.05, 0], kind: [0.35, -0.35, 0.82, 0.5, 0, 0, 1.05, 0.03], fear: [0.8, -0.9, 1.3, -0.4, 0.25, 0, 0.95, 0], strain: [-0.2, 0.7, 0.4, -0.4, 0.15, 0.8, 1.15, 0.04], chew: [0, 0, 0.95, 0.1, 0.12, 0, 0.85, 0], proud: [0.25, 0, 0.85, 0.4, 0, 0, 1, -0.07],
};
