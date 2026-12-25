import { CAR, type CarParams } from './tuning';

export type CarId = 'zenra' | 'quinque' | 'retura' | 'goliath';

export interface CarDef {
  id: CarId;
  name: string;
  blurb: string;
  electric: boolean;
  params: CarParams;
  /** Hitbox: half the model's real width (wheels included) and length, in metres. */
  size: { halfWidth: number; halfLength: number };
  /** 0..1, for the stat bars on the car screen. */
  stats: { speed: number; acceleration: number; grip: number; drift: number };
}

const def = (
  id: CarId, name: string, blurb: string, size: [halfWidth: number, halfLength: number], over: Partial<CarParams>, drift: number, electric = false,
): CarDef => {
  const params = { ...CAR, ...over };
  const scale = (v: number, lo: number, hi: number) => 0.35 + 0.65 * ((v - lo) / (hi - lo));
  return {
    id, name, blurb, electric, params, size: { halfWidth: size[0], halfLength: size[1] },
    stats: {
      speed: scale(params.vTop, 75, 82),
      acceleration: scale(params.accel, 14, 18),
      grip: scale(params.latAccel, 26, 28.5),
      drift,
    },
  };
};

export const CARS: CarDef[] = [
  def('zenra', 'Zenra', 'Balanced all-rounder. Goes where you point it and forgives the rest.', [1.23, 2.3], {}, 0.6),
  def('quinque', 'Quinque', 'Built for the long straights. Highest top speed, slower to reach it.', [1.11, 2.43],
    { vTop: 82, accel: 14.5, latAccel: 27 }, 0.6),
  def('retura', 'Retura-E', 'Electric. Quickest off the line and out of corners, first to run out of speed.', [1.06, 2.25],
    { vTop: 75, accel: 18, latAccel: 28.5 }, 0.65, true),
  def('goliath', 'Goliath', 'Heavy and fast. Throw it in early and let the big, lazy drifts do the work.', [1.12, 2.48],
    { vTop: 80, accel: 14, latAccel: 26, driftYawMul: 1.45 }, 1),
];

export const carById = (id: string): CarDef => CARS.find((c) => c.id === id) ?? CARS[0]!;
