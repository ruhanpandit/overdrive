import { carById, CARS, type CarDef } from '../data/cars';
import type { TrackDef } from '../data/tracks';
import { AI, CONTACT, RACE, type CarParams, type Difficulty } from '../data/tuning';
import { createDriver, drive, type Driver } from './ai';
import { collideWalls, createCar, idleInput, placeCar, stepCar, type CarInput, type CarState } from './car';
import { createRng } from './rng';
import { buildTrack, type Track } from './track';

export type RacePhase = 'grid' | 'countdown' | 'racing' | 'finished';
export type RaceMode = 'race' | 'trial';

export interface RaceCar {
  index: number;
  name: string;
  def: CarDef;
  isPlayer: boolean;
  params: CarParams;
  car: CarState;
  input: CarInput;
  driver: Driver;
  /** Distance raced in track samples. Negative on the grid, 0 at the first crossing of the line. */
  progress: number;
  /** Next checkpoint number. 0 is the first crossing of the line, 8 completes lap 1. */
  nextCheckpoint: number;
  lapsDone: number;
  lapStart: number;
  lastLap: number;
  bestLap: number;
  finishTime: number;
  estimated: boolean;
  position: number;
  wrongWay: number;
  stuck: number;
  resets: number;
  /** Largest car-to-car impact since the view last read it, in m/s. */
  bump: number;
  /** Transform at the previous step, for render interpolation. */
  px: number; pz: number; pyaw: number; pu: number;
}

export interface RaceOptions {
  track: TrackDef;
  mode: RaceMode;
  playerCar: string;
  difficulty: Difficulty;
  seed: number;
  laps?: number;
  /** Let the AI drive the player's car. */
  bot?: boolean;
}

export const RIVAL_NAMES = ['Vega', 'Onyx', 'Kestrel', 'Prism', 'Halo'];

export class Race {
  readonly def: TrackDef;
  readonly track: Track;
  readonly mode: RaceMode;
  readonly laps: number;
  readonly cars: RaceCar[] = [];
  /** Cars in race order. */
  readonly order: RaceCar[] = [];
  readonly player: RaceCar;
  phase: RacePhase = 'grid';
  countdown: number = RACE.countdown;
  /** Seconds since GO. */
  time = 0;
  bot: boolean;

  constructor(opts: RaceOptions, track = buildTrack(opts.track.points)) {
    this.def = opts.track;
    this.track = track;
    this.mode = opts.mode;
    this.laps = opts.mode === 'trial' ? Infinity : (opts.laps ?? opts.track.laps);
    this.bot = opts.bot ?? false;
    const rng = createRng(opts.seed);
    const count = opts.mode === 'trial' ? 1 : RACE.cars;
    const player = carById(opts.playerCar);
    const pool = [...CARS.filter((c) => c !== player), ...CARS];
    for (let i = 0; i < count; i++) {
      const isPlayer = i === 0;
      const def = isPlayer ? player : pool[i - 1]!;
      // The player starts last. Rivals fill the slots in front.
      const slot = isPlayer ? count - 1 : i - 1;
      const back = RACE.gridFirstRow + Math.floor(slot / 2) * RACE.gridRowGap + (slot % 2) * (RACE.gridRowGap / 2);
      const samplesBack = Math.round(back / track.ds);
      const lane = slot % 2 ? RACE.gridSide : -RACE.gridSide;
      const params = { ...def.params };
      const spread = count > 1 ? ((i % RACE.cars) / (RACE.cars - 1)) * 2 - 1 : 0;
      const car = createCar(track, track.n - samplesBack, lane);
      const driver = createDriver(track, params, opts.difficulty, rng, isPlayer ? 0 : spread * AI.lineOffset);
      driver.offset = lane;
      this.cars.push({
        index: i, name: isPlayer ? 'You' : RIVAL_NAMES[i - 1]!, def, isPlayer, params, car, input: idleInput(), driver,
        progress: -samplesBack, nextCheckpoint: 0, lapsDone: 0, lapStart: 0, lastLap: 0, bestLap: 0,
        finishTime: 0, estimated: false, position: slot + 1, wrongWay: 0, stuck: 0, resets: 0, bump: 0,
        px: car.x, pz: car.z, pyaw: car.yaw, pu: car.u,
      });
    }
    this.player = this.cars[0]!;
    this.order.push(...this.cars);
    this.rank();
  }

  get checkpointGap(): number {
    return this.track.n / RACE.checkpoints;
  }

  start(): void {
    if (this.phase === 'grid') this.phase = 'countdown';
  }

  /** Advances the race by one fixed step. The input is copied into the player's car. */
  step(dt: number, input: CarInput): void {
    for (let q = 0; q < this.cars.length; q++) {
      const r = this.cars[q]!;
      r.px = r.car.x;
      r.pz = r.car.z;
      r.pyaw = r.car.yaw;
      r.pu = r.car.u;
    }
    if (this.phase === 'grid') return;
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      if (this.countdown > 1e-9) return;
      this.countdown = 0;
      this.phase = 'racing';
    }
    this.time += dt;

    for (let q = 0; q < this.cars.length; q++) {
      const r = this.cars[q]!;
      if (r.isPlayer && !this.bot && this.phase === 'racing') {
        r.input.throttle = input.throttle;
        r.input.brake = input.brake;
        r.input.steer = input.steer;
        r.input.drift = input.drift;
        r.input.boost = input.boost;
      } else {
        if (!r.isPlayer) this.rubberBand(r);
        drive(q, r.driver, this.cars, this.track, r.params, dt, r.input);
      }
      stepCar(r.car, r.input, this.track, dt, r.params, RACE.slopeGravity);
    }
    this.collideCars();
    for (let q = 0; q < this.cars.length; q++) this.updateProgress(this.cars[q]!, dt);
    this.rank();
  }

  /** Puts a car back on the centreline facing forward. Progress is kept. */
  reset(r: RaceCar): void {
    const boost = r.car.boost;
    const before = r.car.u;
    placeCar(r.car, this.track, r.car.i, 0);
    r.car.boost = boost;
    r.car.vf = RACE.resetSpeed;
    r.progress += this.wrap(r.car.u - before);
    r.driver.offset = 0;
    r.stuck = r.wrongWay = 0;
    r.resets++;
    r.px = r.car.x;
    r.pz = r.car.z;
    r.pyaw = r.car.yaw;
    r.pu = r.car.u;
  }

  private rubberBand(r: RaceCar): void {
    const gap = (this.player.progress - r.progress) * this.track.ds;
    const f = Math.max(-1, Math.min(1, gap / 150));
    r.params.vTop = r.def.params.vTop * (1 + f * AI.rubberBand);
  }

  private wrap(d: number): number {
    const n = this.track.n;
    return d > n / 2 ? d - n : d < -n / 2 ? d + n : d;
  }

  private updateProgress(r: RaceCar, dt: number): void {
    const c = r.car, moved = this.wrap(c.u - r.pu);
    r.progress += moved;

    const s = this.track.samples[c.i]!;
    const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
    const along = (sn * c.vf - cs * c.vr) * s.tx + (cs * c.vf + sn * c.vr) * s.tz;
    r.wrongWay = along < -1.5 ? r.wrongWay + dt : 0;

    const still = Math.abs(c.vf) < 1.5 && Math.abs(c.vr) < 1.5;
    r.stuck = still && r.input.throttle > 0.5 ? r.stuck + dt : 0;
    if (r.stuck >= RACE.stuckSeconds) this.reset(r);

    // Progress is continuous, so checkpoints can only be passed in order and only once.
    const line = r.nextCheckpoint * this.checkpointGap;
    if (r.progress < line) return;
    const crossedAt = this.time - (moved > 0 ? Math.min(dt, ((r.progress - line) / moved) * dt) : 0);
    if (r.nextCheckpoint === 0) {
      r.lapStart = crossedAt;
    } else if (r.nextCheckpoint % RACE.checkpoints === 0) {
      r.lapsDone++;
      r.lastLap = crossedAt - r.lapStart;
      r.lapStart = crossedAt;
      if (!r.finishTime && (!r.bestLap || r.lastLap < r.bestLap)) r.bestLap = r.lastLap;
      if (r.lapsDone >= this.laps && !r.finishTime) {
        r.finishTime = crossedAt;
        if (r.isPlayer) this.finish();
      }
    }
    r.nextCheckpoint++;
  }

  /** Ends the race and estimates times for anyone still running. */
  private finish(): void {
    this.phase = 'finished';
    const total = this.laps * this.track.n;
    for (const r of this.cars) {
      if (r.finishTime) continue;
      const pace = Math.max(20, (Math.max(0, r.progress) * this.track.ds) / this.time);
      r.finishTime = Math.max(this.player.finishTime + 0.01, this.time + ((total - r.progress) * this.track.ds) / pace);
      r.estimated = true;
    }
  }

  /** Insertion sort: the order rarely changes, and this allocates nothing. */
  private rank(): void {
    const o = this.order;
    for (let i = 1; i < o.length; i++) {
      const r = o[i]!;
      let j = i - 1;
      while (j >= 0 && ahead(r, o[j]!)) { o[j + 1] = o[j]!; j--; }
      o[j + 1] = r;
    }
    for (let i = 0; i < o.length; i++) o[i]!.position = i + 1;
  }

  private collideCars(): void {
    const cars = this.cars;
    for (let a = 0; a < cars.length; a++) {
      for (let b = a + 1; b < cars.length; b++) contact(cars[a]!, cars[b]!, this.track);
    }
  }
}

function ahead(a: RaceCar, b: RaceCar): boolean {
  if (a.finishTime && b.finishTime) return a.finishTime < b.finishTime;
  if (a.finishTime || b.finishTime) return !!a.finishTime;
  return a.progress > b.progress;
}

/** Cars are two circles each. Overlaps separate equally and share speed along the contact normal. */
function contact(ra: RaceCar, rb: RaceCar, track: Track): void {
  const a = ra.car, b = rb.car;
  const cx = b.x - a.x, cz = b.z - a.z;
  const reach = 2 * (CONTACT.radius + CONTACT.offset);
  if (cx * cx + cz * cz > reach * reach) return;
  const sa = Math.sin(a.yaw), ca = Math.cos(a.yaw), sb = Math.sin(b.yaw), cb = Math.cos(b.yaw);
  let depth = 0, nx = 0, nz = 0;
  for (let i = -1; i <= 1; i += 2) {
    for (let j = -1; j <= 1; j += 2) {
      const dx = cx + CONTACT.offset * (j * sb - i * sa), dz = cz + CONTACT.offset * (j * cb - i * ca);
      const dist = Math.hypot(dx, dz), over = 2 * CONTACT.radius - dist;
      if (over > depth) {
        depth = over;
        if (dist > 1e-6) { nx = dx / dist; nz = dz / dist; } else { nx = ca; nz = -sa; }
      }
    }
  }
  if (depth <= 0) return;
  a.x -= (nx * depth) / 2;
  a.z -= (nz * depth) / 2;
  b.x += (nx * depth) / 2;
  b.z += (nz * depth) / 2;

  const avx = sa * a.vf - ca * a.vr, avz = ca * a.vf + sa * a.vr;
  const bvx = sb * b.vf - cb * b.vr, bvz = cb * b.vf + sb * b.vr;
  const closing = (avx - bvx) * nx + (avz - bvz) * nz;
  if (closing > 0) {
    const dv = Math.min(CONTACT.maxDv, ((1 + CONTACT.restitution) * closing) / 2);
    const ax = avx - dv * nx, az = avz - dv * nz, bx = bvx + dv * nx, bz = bvz + dv * nz;
    a.vf = sa * ax + ca * az;
    a.vr = -ca * ax + sa * az;
    b.vf = sb * bx + cb * bz;
    b.vr = -cb * bx + sb * bz;
    ra.bump = Math.max(ra.bump, closing);
    rb.bump = Math.max(rb.bump, closing);
  }
  collideWalls(a, track);
  collideWalls(b, track);
}
