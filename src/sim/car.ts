import type { CarParams } from '../data/tuning';
import { locate, type Location, type Track } from './track';

export interface CarInput {
  /** 0..1 */ throttle: number;
  /** 0..1 */ brake: number;
  /** -1..1, positive turns right. */ steer: number;
  drift: boolean;
  boost: boolean;
}

export interface CarState {
  x: number; z: number; yaw: number;
  /** Forward and sideways speed relative to the car. */
  vf: number; vr: number;
  yawRate: number;
  /** 1 is full grip, 0 is a full drift. */
  grip: number;
  boost: number;
  drifting: boolean;
  boosting: boolean;
  slip: number;
  /** Nearest track sample, lateral offset and continuous sample position. */
  i: number; d: number; u: number;
  /** Touching a wall this step, and the speed into it. */
  hit: boolean;
  impact: number;
  /** Wall contacts harder than 2 m/s. */
  hits: number;
}

/** Half the car's width, kept clear of the wall. */
export const WALL_MARGIN = 1.1;

export const idleInput = (): CarInput => ({ throttle: 0, brake: 0, steer: 0, drift: false, boost: false });

export function createCar(track: Track, i = 0, d = 0): CarState {
  const car = {
    x: 0, z: 0, yaw: 0, vf: 0, vr: 0, yawRate: 0, grip: 1, boost: 0, drifting: false, boosting: false,
    slip: 0, i, d, u: i, hit: false, impact: 0, hits: 0,
  };
  placeCar(car, track, i, d);
  return car;
}

export function placeCar(car: CarState, track: Track, i: number, d: number): void {
  const s = track.samples[i]!;
  car.x = s.x - s.tz * d;
  car.z = s.z + s.tx * d;
  car.yaw = Math.atan2(s.tx, s.tz);
  car.vf = car.vr = car.yawRate = car.slip = car.impact = 0;
  car.grip = 1;
  car.drifting = car.boosting = car.hit = false;
  car.i = i;
  car.d = d;
  car.u = i;
}

const here: Location = { i: 0, d: 0, u: 0 };

/**
 * One fixed step of the arcade handling model.
 * Turning rotates the car but not its velocity, which creates sideways slip.
 * Grip removes that slip quickly; drifting removes it slowly.
 */
export function stepCar(c: CarState, input: CarInput, track: Track, dt: number, p: CarParams, slopeGravity = 0): void {
  const v = Math.max(0, c.vf);
  const drift = v > 15 && input.drift && (Math.abs(input.steer) > 0.25 || c.grip < 0.5);
  c.grip = drift ? 0 : Math.min(1, c.grip + dt / p.driftRecover);
  const g = c.grip;

  const boosting = input.boost && c.boost > 0;
  if (boosting) c.boost = Math.max(0, c.boost - dt / p.boostSeconds);

  const top = p.vTop * (boosting ? p.boostTopMul : 1);
  let a = input.throttle * (p.accel + (boosting ? p.boostAccel : 0)) * (1 - (v / top) ** 2);
  if (!input.throttle) a -= p.coast * Math.sign(c.vf) * Math.min(1, Math.abs(c.vf));
  if (input.brake) a = c.vf > 0.5 ? -p.brake * input.brake : c.vf > -p.reverseTop ? -8 * input.brake : 0;
  if (slopeGravity) {
    const s = track.samples[c.i]!;
    a -= slopeGravity * s.grade * (Math.sin(c.yaw) * s.tx + Math.cos(c.yaw) * s.tz);
  }
  c.vf += a * dt;

  const speed = Math.abs(c.vf);
  const maxYaw = Math.min(speed / p.minRadius, p.latAccel / Math.max(speed, 1)) * (p.driftYawMul + (1 - p.driftYawMul) * g);
  const target = -input.steer * maxYaw * Math.sign(c.vf || 1);
  c.yawRate += (target - c.yawRate) * (1 - Math.exp(-p.yawResponse * dt));
  const dYaw = c.yawRate * dt;
  c.yaw += dYaw;

  // World velocity is unchanged by the turn, so rotate it in the car's frame.
  const cd = Math.cos(dYaw), sd = Math.sin(dYaw);
  const f = c.vf * cd - c.vr * sd;
  const r = c.vf * sd + c.vr * cd;
  const r2 = r * Math.exp(-(p.driftGripRate + (p.gripRate - p.driftGripRate) * g) * dt);
  // Part of the lost sideways speed is returned as forward speed.
  const keep = p.driftKeep + (1 - p.driftKeep) * g;
  c.vf = Math.sign(f || 1) * Math.sqrt(f * f + keep * (r * r - r2 * r2));
  c.vr = r2;

  c.slip = Math.atan2(Math.abs(c.vr), Math.max(1, c.vf));
  if (drift) c.boost = Math.min(1, c.boost + dt * 0.35 * Math.min(1, c.slip / 0.35));
  c.drifting = drift;
  c.boosting = boosting;

  const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
  c.x += (sn * c.vf - cs * c.vr) * dt;
  c.z += (cs * c.vf + sn * c.vr) * dt;
  c.hit = false;
  c.impact = 0;
  collideWalls(c, track);
}

/**
 * Keeps the car inside the road and bleeds speed according to the angle of the hit.
 * With a size, the corners are kept inside too, so an angled nose or tail cannot poke through.
 */
export function collideWalls(c: CarState, track: Track, size?: { halfWidth: number; halfLength: number }): void {
  locate(track, c.x, c.z, c.i, here);
  c.i = here.i;
  c.d = here.d;
  c.u = here.u;
  const s = track.samples[here.i]!;
  let margin = WALL_MARGIN;
  if (size) {
    const along = Math.sin(c.yaw) * s.tx + Math.cos(c.yaw) * s.tz, across = Math.sqrt(Math.max(0, 1 - along * along));
    margin = size.halfWidth * Math.abs(along) + size.halfLength * across;
  }
  const limit = s.w / 2 - margin;
  if (Math.abs(here.d) <= limit) return;

  const side = Math.sign(here.d);
  const nx = -s.tz * side, nz = s.tx * side;
  const over = Math.abs(here.d) - limit;
  c.x -= nx * over;
  c.z -= nz * over;
  c.d = side * limit;
  const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
  let vx = sn * c.vf - cs * c.vr, vz = cs * c.vf + sn * c.vr;
  const vn = vx * nx + vz * nz;
  if (vn <= 0) return;
  vx -= 1.3 * vn * nx;
  vz -= 1.3 * vn * nz;
  const keep = 1 - Math.min(0.35, vn * 0.02);
  vx *= keep;
  vz *= keep;
  c.vf = sn * vx + cs * vz;
  c.vr = -cs * vx + sn * vz;
  c.hit = true;
  c.impact = Math.max(c.impact, vn);
  if (vn > 2) c.hits++;
}
