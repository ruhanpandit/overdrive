import { AI, atStrength, CAR, type CarParams, type Difficulty } from '../data/tuning';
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

const lines = new WeakMap<Track, Float64Array>();

/** The flattest path through every bend, as a sideways offset from the centreline at each sample. Worked out once per track. */
export function racingLine(track: Track): Float64Array {
  const known = lines.get(track);
  if (known) return known;
  const { n, samples: s } = track, o = new Float64Array(n);
  // Bend energy, from long waves to short ones. Each point moves to where the cubic through its neighbours wants it.
  for (let h = 32; h >= 1; h >>= 1) for (let pass = 0; pass < 160; pass++) for (let i = 0; i < n; i++) {
    const m = s[i]!;
    let x = 0, z = 0;
    for (let q = -2; q <= 2; q++) {
      if (!q) continue;
      const j = (i + q * h + n * 2) % n, p = s[j]!, w = Math.abs(q) === 1 ? 4 / 6 : -1 / 6;
      x += (p.x - p.tz * o[j]!) * w;
      z += (p.z + p.tx * o[j]!) * w;
    }
    const room = m.w / 2 - AI.lineMargin;
    o[i] = clamp((x - m.x) * -m.tz + (z - m.z) * m.tx, -room, room);
  }
  lines.set(track, o);
  return o;
}

/** speedProfile for a path that runs beside the centreline. */
export function pathProfile(track: Track, path: Float64Array, lat: number, brake: number, top: number): Float64Array {
  const { n, samples: s } = track, v = new Float64Array(n), step = new Float64Array(n);
  const x = (i: number) => s[i % n]!.x - s[i % n]!.tz * path[i % n]!, z = (i: number) => s[i % n]!.z + s[i % n]!.tx * path[i % n]!;
  for (let i = 0; i < n; i++) {
    const a = i + n - 4, c = i + 4, ax = x(i) - x(a), az = z(i) - z(a), bx = x(c) - x(i), bz = z(c) - z(i);
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz), k = (2 * Math.abs(ax * bz - az * bx)) / (la * lb * Math.hypot(ax + bx, az + bz));
    v[i] = Math.min(top, Math.sqrt(lat / Math.max(1e-4, k)));
    step[i] = lb / 4;
  }
  for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[(i + 1) % n]! ** 2 + 2 * brake * step[i]!));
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
export interface Traffic { car: CarState; progress: number; gone?: boolean }

export interface Driver {
  profile: Float64Array;
  /** Where this driver likes to be, metres right of the centreline at each sample. */
  path: Float64Array;
  /** Metres away from the path to pass or give room, eased toward the wanted value. */
  offset: number;
  usesBoost: boolean;
  driftRadius: number;
  /** Speed scale for a damaged car, so it does not enter corners it can no longer take. */
  care: number;
  boosting: boolean;
}

export function createDriver(track: Track, p: CarParams, difficulty: Difficulty, rng: Rng, line: number): Driver {
  const pace = 1 + (rng() * 2 - 1) * AI.paceVariation, skill = clamp(difficulty / 100, 0, 1);
  const lat = p.latAccel * Math.min(AI.maxGrip, atStrength(AI.cornerGrip, difficulty) * pace);
  // The weakest rivals also hold back on the straights.
  const lift = 0.85 + 0.15 * Math.min(1, difficulty / 25);
  // Better drivers use more of the racing line. The rest of the time everyone has their own lane.
  const best = racingLine(track), use = atStrength(AI.lineUse, difficulty), own = clamp(line, -AI.lineOffset, AI.lineOffset) * (1 - skill * 0.6);
  const path = best.map((o, i) => {
    const half = track.samples[i]!.w / 2;
    return clamp(o * use + own * half * clamp(1.4 - Math.abs(track.samples[(i + 6) % track.n]!.k) * 70, 0, 1), AI.lineMargin - half, half - AI.lineMargin);
  });
  return {
    profile: pathProfile(track, path, lat, atStrength(AI.planBrake, difficulty), lift < 1 ? p.vTop * lift : p.vTop * p.boostTopMul * 1.1),
    path,
    offset: 0,
    usesBoost: difficulty >= AI.boostFrom,
    driftRadius: atStrength(AI.driftRadius, difficulty),
    care: 1,
    boosting: false,
  };
}

/** Metres between the middles of two cars side by side. */
const CLEARANCE = 3.4;
/** The same, when choosing how near to come to somebody. Ends up a little less, because cars swing wide of their aim. */
const ROOM = 4;
/** Closer than this, one car's nose is beside the other's tail. */
const OVERLAP = 6;

export function drive(
  self: number, driver: Driver, traffic: readonly Traffic[], track: Track, p: CarParams, dt: number, out: CarInput,
): void {
  const me = traffic[self]!, c = me.car, { samples, n, ds } = track;
  const half = samples[c.i]!.w / 2 - 2.2;
  const ahead = (c.i + Math.round((8 + Math.max(0, c.vf) * 0.35) / ds)) % n, line = driver.path[ahead]!;
  let want = line, lo = -half, hi = half, left = -half - 2, right = half + 2, limit = Infinity, yieldTo = Infinity, followed = false;

  // Move to the freer side of a slower car, and give room to one alongside.
  let nearest: number = AI.avoidDistance;
  for (let q = 0; q < traffic.length; q++) {
    if (q === self) continue;
    const o = traffic[q]!;
    if (o.gone) continue;
    const gap = (o.progress - me.progress) * ds;
    const side = o.car.d - c.d, closing = o.car.vf - c.vf;
    // Hold the lane: never move toward a car alongside, or across the nose of one about to be.
    // One squarely behind is simply following, so it has no claim to the space.
    const claim = gap >= 0 ? gap < OVERLAP : -gap < OVERLAP + AI.cutInRoom + Math.max(0, closing) * AI.cutInTime && (-gap < OVERLAP || Math.abs(side) > 1.9);
    if (claim) {
      // Whoever is behind gives way.
      if (gap > 0) yieldTo = Math.min(yieldTo, o.car.vf - 3);
      // But never brakes in front of somebody.
      else if (gap < -OVERLAP) followed = true;
      if (side >= 0) { hi = Math.min(hi, Math.max(c.d - 0.5, o.car.d - ROOM)); right = Math.min(right, o.car.d); } else { lo = Math.max(lo, Math.min(c.d + 0.5, o.car.d + ROOM)); left = Math.max(left, o.car.d); }
    }
    // No way past yet: match the speed of the car in front instead of leaning on it.
    if (gap > 0 && gap < AI.avoidDistance && Math.abs(side) < 2.1) limit = Math.min(limit, o.car.vf + Math.max(0, gap - 5) * AI.followGain);
    if (gap > 4.6 && gap < nearest && c.vf > o.car.vf + 0.5 && Math.abs(o.car.d - want) < CLEARANCE) {
      nearest = gap;
      want = o.car.d > 0 ? o.car.d - CLEARANCE : o.car.d + CLEARANCE;
    } else if (Math.abs(gap) <= 4.6 && Math.abs(side) < CLEARANCE && nearest === AI.avoidDistance) {
      want = o.car.d - (side >= 0 ? CLEARANCE : -CLEARANCE);
    }
  }
  // Boxed in: split the gap, or back out of one that is too narrow.
  if (lo > hi) {
    lo = hi = Math.max(-half, Math.min(half, (left + right) / 2));
    if (right - left < 5.2 && !followed) limit = Math.min(limit, yieldTo);
  }
  want = clamp(want, lo, hi) - line;
  driver.offset += clamp(want - driver.offset, -5 * dt, 5 * dt);

  // Off the ideal path the bend is tighter than planned.
  const v = Math.min(limit, driver.profile[(c.i + 3) % n]! * driver.care * (1 - Math.min(0.12, Math.abs(driver.offset) * AI.offLineCaution)));
  out.steer = pursue(c, track, p, clamp(line + driver.offset, lo, hi));
  out.throttle = c.vf < v ? 1 : 0;
  out.brake = c.vf > v + 2 ? 1 : 0;

  // Drift the tighter corners for boost, then spend it where the road opens up.
  const radius = 1 / Math.max(1e-4, Math.abs(samples[c.i]!.k));
  out.drift = driver.usesBoost && radius < driver.driftRadius && c.vf > 20 && Math.abs(c.d) < half * 0.6;
  if (driver.boosting) {
    driver.boosting = c.boost > 0 && v > c.vf + 1;
  } else if (driver.usesBoost && c.boost > 0.2) {
    // Worth it out of a bend or down a straight: well below the limit here and for the next 80 m.
    driver.boosting = !out.drift && v > c.vf + 5 && driver.profile[(c.i + 40) % n]! > c.vf + 5;
  }
  out.boost = driver.boosting;
}
