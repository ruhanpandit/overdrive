import { AI, CAR, cornerGrip, type CarParams, type Difficulty } from '../data/tuning';
import type { Rng } from './rng';
import type { CarInput, CarState } from './car';
import type { Track } from './track';

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Highest speed at each sample that still allows braking for everything ahead. */
export function speedProfile(track: Track, lat = 22, brake = 20, top = 78): Float64Array {
  const { n, ds, samples } = track;
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.min(top, Math.sqrt(lat / Math.max(1e-4, Math.abs(samples[i]!.k))));
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[(i + 1) % n]! ** 2 + 2 * brake * ds));
  }
  return v;
}

/** Pure-pursuit steering toward a point `lookahead` metres down the road, offset sideways. */
function pursue(c: CarState, track: Track, p: CarParams, offset: number): number {
  const look = 8 + Math.max(0, c.vf) * 0.35;
  const s = track.samples[(c.i + Math.round(look / track.ds)) % track.n]!;
  const tx = s.x - s.tz * offset, tz = s.z + s.tx * offset;
  let e = Math.atan2(tx - c.x, tz - c.z) - c.yaw;
  e = Math.atan2(Math.sin(e), Math.cos(e));
  const want = (2 * c.vf * Math.sin(e)) / look;
  const maxYaw = Math.min(c.vf / p.minRadius, p.latAccel / Math.max(c.vf, 1)) || 1;
  return clamp(-want / Math.max(maxYaw, 0.05), -1, 1);
}

/** The simple centreline bot used for reference lap times. */
export function referenceBot(c: CarState, track: Track, profile: Float64Array, out: CarInput, p: CarParams = CAR): void {
  const v = profile[(c.i + 3) % track.n]!;
  out.steer = pursue(c, track, p, 0);
  out.throttle = c.vf < v ? 1 : 0;
  out.brake = c.vf > v + 2 ? 1 : 0;
  out.drift = false;
  out.boost = false;
}

/** What a driver needs to know about every car, itself included. */
export interface Traffic { car: CarState; progress: number }

export interface Driver {
  profile: Float64Array;
  /** Preferred lateral offset as a fraction of half the road width. */
  line: number;
  /** Current offset in metres, eased toward the wanted one. */
  offset: number;
  usesBoost: boolean;
  /** Speed scale for a damaged car, so it does not enter corners it can no longer take. */
  care: number;
  boosting: boolean;
}

export function createDriver(track: Track, p: CarParams, difficulty: Difficulty, rng: Rng, line: number): Driver {
  const pace = 1 + (rng() * 2 - 1) * AI.paceVariation;
  const lat = p.latAccel * cornerGrip(difficulty) * pace;
  // The weakest rivals also hold back on the straights.
  const lift = 0.85 + 0.15 * Math.min(1, difficulty / 25);
  return {
    profile: speedProfile(track, lat, AI.planBrake, lift < 1 ? p.vTop * lift : p.vTop * p.boostTopMul * 1.1),
    line: clamp(line, -AI.lineOffset, AI.lineOffset),
    offset: 0,
    usesBoost: difficulty >= AI.boostFrom,
    care: 1,
    boosting: false,
  };
}

const CLEARANCE = 3.4;

export function drive(
  self: number, driver: Driver, traffic: readonly Traffic[], track: Track, p: CarParams, dt: number, out: CarInput,
): void {
  const me = traffic[self]!, c = me.car, { samples, n, ds } = track;
  const half = samples[c.i]!.w / 2 - 2.2;
  const bend = Math.abs(samples[(c.i + 12) % n]!.k);
  let want = driver.line * (samples[c.i]!.w / 2) * clamp(1.4 - bend * 70, 0, 1);

  // Move to the freer side of a slower car, and give room to one alongside.
  let nearest: number = AI.avoidDistance;
  for (let q = 0; q < traffic.length; q++) {
    if (q === self) continue;
    const o = traffic[q]!;
    const gap = (o.progress - me.progress) * ds;
    const side = o.car.d - c.d;
    if (gap > 4.6 && gap < nearest && c.vf > o.car.vf + 0.5 && Math.abs(o.car.d - want) < CLEARANCE) {
      nearest = gap;
      want = o.car.d > 0 ? o.car.d - CLEARANCE : o.car.d + CLEARANCE;
    } else if (Math.abs(gap) <= 4.6 && Math.abs(side) < CLEARANCE && nearest === AI.avoidDistance) {
      want = o.car.d - (side >= 0 ? CLEARANCE : -CLEARANCE);
    }
  }
  want = clamp(want, -half, half);
  driver.offset += clamp(want - driver.offset, -7 * dt, 7 * dt);

  const v = driver.profile[(c.i + 3) % n]! * driver.care;
  out.steer = pursue(c, track, p, driver.offset);
  out.throttle = c.vf < v ? 1 : 0;
  out.brake = c.vf > v + 2 ? 1 : 0;

  // Drift the tighter corners for boost, then spend it where the road opens up.
  const radius = 1 / Math.max(1e-4, Math.abs(samples[c.i]!.k));
  out.drift = driver.usesBoost && radius < 90 && c.vf > 20 && Math.abs(c.d) < half * 0.6;
  if (driver.boosting) {
    driver.boosting = c.boost > 0 && v > p.vTop;
  } else if (driver.usesBoost && c.boost > 0.2) {
    driver.boosting = driver.profile[(c.i + 40) % n]! > p.vTop && v > p.vTop;
  }
  out.boost = driver.boosting;
}
