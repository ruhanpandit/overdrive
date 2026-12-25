import { carById, CARS, type CarDef } from '../data/cars';
import type { TrackDef } from '../data/tracks';
import { AI, CONTACT, CRASH_SHARE, RACE, SHOCK_FADE, type CarParams, type DamageLevel, type Difficulty } from '../data/tuning';
import { createDriver, drive, type Driver } from './ai';
import { addHit, noDamage, noWear, updateWear, type Damage, type Wear } from './damage';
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
  /** When a knockout cut this car, or 0. */
  outAt: number;
  /** A rival that was cut. It is off the track and nothing touches it. */
  gone: boolean;
  position: number;
  wrongWay: number;
  stuck: number;
  resets: number;
  /** Largest car-to-car impact since the view last read it, in m/s. */
  bump: number;
  damage: Damage;
  wear: Wear;
  /** Hardest recent hit, fading, so one long crash is not counted at every step. */
  shock: number;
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
  /** How much crashes hurt, for every car. Off if left out. */
  damage?: DamageLevel;
  /** Named rivals and their cars, front of the grid first. Five defaults if left out. */
  field?: { name: string; car: string }[];
  /** Cuts whoever is last at `first` seconds and then `every` seconds. The last car running wins. */
  knockout?: { first: number; every: number };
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
  /** Race time of the next cut. Infinity outside knockouts. */
  nextCut: number;
  private readonly cutEvery: number;
  /** Cars still in it. */
  running: number;
  /** The latest car cut. */
  lastOut: RaceCar | null = null;
  private damageLevel: DamageLevel;

  constructor(opts: RaceOptions, track = buildTrack(opts.track.points)) {
    this.def = opts.track;
    this.track = track;
    this.mode = opts.mode;
    this.laps = opts.knockout ? Infinity : (opts.laps ?? (opts.mode === 'trial' ? Infinity : opts.track.laps));
    this.nextCut = opts.knockout?.first ?? Infinity;
    this.cutEvery = opts.knockout?.every ?? Infinity;
    this.bot = opts.bot ?? false;
    this.damageLevel = opts.damage ?? 'off';
    const rng = createRng(opts.seed);
    const count = opts.mode === 'trial' ? 1 : opts.field ? opts.field.length + 1 : RACE.cars;
    this.running = count;
    const player = carById(opts.playerCar);
    const pool = [...CARS.filter((c) => c !== player), ...CARS];
    for (let i = 0; i < count; i++) {
      const isPlayer = i === 0;
      const entry = isPlayer ? undefined : opts.field?.[i - 1];
      const def = isPlayer ? player : entry ? carById(entry.car) : pool[i - 1]!;
      // The player starts last. Rivals fill the slots in front.
      const slot = isPlayer ? count - 1 : i - 1;
      const back = RACE.gridFirstRow + Math.floor(slot / 2) * RACE.gridRowGap + (slot % 2) * (RACE.gridRowGap / 2);
      const samplesBack = Math.round(back / track.ds);
      const lane = slot % 2 ? RACE.gridSide : -RACE.gridSide;
      const params = { ...def.params };
      const spread = count > 1 ? ((i % RACE.cars) / (RACE.cars - 1)) * 2 - 1 : 0;
      const car = createCar(track, track.n - samplesBack, lane);
      const driver = createDriver(track, params, opts.difficulty, rng, isPlayer ? 0 : Math.sign(lane) * Math.abs(spread) * AI.lineOffset);
      // Pull away straight ahead: everyone's own lane is on the side of the road they start from.
      driver.offset = lane - driver.path[car.i]!;
      this.cars.push({
        index: i, name: isPlayer ? 'You' : (entry?.name ?? RIVAL_NAMES[i - 1]!), def, isPlayer, params, car, input: idleInput(), driver,
        progress: -samplesBack, nextCheckpoint: 0, lapsDone: 0, lapStart: 0, lastLap: 0, bestLap: 0,
        finishTime: 0, estimated: false, outAt: 0, gone: false, position: slot + 1, wrongWay: 0, stuck: 0, resets: 0, bump: 0, damage: noDamage(), wear: noWear(), shock: 0,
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
      if (r.gone) continue;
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
      if (r.wear.pull) r.input.steer = Math.max(-1, Math.min(1, r.input.steer + r.wear.pull * Math.min(1, Math.abs(r.car.vf) / 20)));
      stepCar(r.car, r.input, this.track, dt, r.params, RACE.slopeGravity);
      collideWalls(r.car, this.track, r.def.size);
    }
    this.collideCars();
    if (this.damageLevel !== 'off') for (let q = 0; q < this.cars.length; q++) if (!this.cars[q]!.gone) this.wallDamage(this.cars[q]!, dt);
    for (let q = 0; q < this.cars.length; q++) if (!this.cars[q]!.gone) this.updateProgress(this.cars[q]!, dt);
    this.rank();
    if (this.phase === 'racing' && this.time >= this.nextCut) this.cut();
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

  get damage(): DamageLevel {
    return this.damageLevel;
  }

  /** Changing the setting mid-race keeps existing dents, except Off, which repairs everyone. */
  setDamage(level: DamageLevel): void {
    this.damageLevel = level;
    for (const r of this.cars) {
      if (level === 'off') Object.assign(r.damage, noDamage());
      this.applyWear(r);
    }
  }

  private applyWear(r: RaceCar): void {
    updateWear(r.wear, r.damage, this.damageLevel);
    r.params.vTop = r.def.params.vTop * r.wear.speed;
    r.params.accel = r.def.params.accel * r.wear.accel;
    r.params.latAccel = r.def.params.latAccel * r.wear.grip;
    r.driver.care = Math.sqrt(r.wear.grip);
  }

  /** `nx, nz` points from the car toward whatever it hit. */
  private hurt(r: RaceCar, nx: number, nz: number, speed: number): void {
    if (speed <= r.shock) return;
    const s = Math.sin(r.car.yaw), c = Math.cos(r.car.yaw);
    const fresh = r.shock > 0 ? speed - r.shock : speed;
    r.shock = speed;
    if (addHit(r.damage, this.damageLevel, nx * s + nz * c, nz * s - nx * c, fresh)) this.applyWear(r);
  }

  private wallDamage(r: RaceCar, dt: number): void {
    r.shock = Math.max(0, r.shock - SHOCK_FADE * dt);
    if (r.car.impact <= 0) return;
    const s = this.track.samples[r.car.i]!, side = Math.sign(r.car.d);
    this.hurt(r, -s.tz * side, s.tx * side, r.car.impact);
  }

  private touch(a: RaceCar, b: RaceCar, first: boolean): boolean {
    if (!contact(a, b, this.track, first)) return false;
    if (first && crash.closing > 0 && this.damageLevel !== 'off') {
      this.hurt(a, crash.nx, crash.nz, crash.closing * CRASH_SHARE);
      this.hurt(b, -crash.nx, -crash.nz, crash.closing * CRASH_SHARE);
    }
    return true;
  }

  private rubberBand(r: RaceCar): void {
    const gap = (this.player.progress - r.progress) * this.track.ds;
    const f = Math.max(-1, Math.min(1, gap / 150));
    r.params.vTop = r.def.params.vTop * r.wear.speed * (1 + f * AI.rubberBand);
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

  /** Takes out the last car still running. */
  private cut(): void {
    this.nextCut += this.cutEvery;
    const r = this.order[this.running - 1]!;
    r.outAt = this.time;
    this.lastOut = r;
    this.running--;
    if (r.isPlayer || this.running === 1) this.phase = 'finished';
    if (r.isPlayer) return;
    r.gone = true;
    // Far behind everyone, so the drivers still running ignore it.
    r.progress = -1e9;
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
    for (let pass = 0; pass < CONTACT.passes; pass++) {
      let touched = false;
      for (let a = 0; a < cars.length; a++) {
        for (let b = a + 1; b < cars.length; b++) if (!cars[a]!.gone && !cars[b]!.gone && this.touch(cars[a]!, cars[b]!, pass === 0)) touched = true;
      }
      if (!touched) return;
    }
  }
}

function ahead(a: RaceCar, b: RaceCar): boolean {
  if (a.outAt || b.outAt) return !a.outAt || (b.outAt > 0 && a.outAt > b.outAt);
  if (a.finishTime && b.finishTime) return a.finishTime < b.finishTime;
  if (a.finishTime || b.finishTime) return !!a.finishTime;
  return a.progress > b.progress;
}

/** Details of the last contact, reused so that nothing is allocated. */
const crash = { closing: 0, nx: 0, nz: 0 };

/**
 * Cars are boxes the size of their models. The shallowest overlap decides which way they part:
 * side by side they slide apart sideways, nose to tail they stop each other.
 * Returns true if they were touching.
 */
function contact(ra: RaceCar, rb: RaceCar, track: Track, exchange: boolean): boolean {
  const a = ra.car, b = rb.car, wa = ra.def.size.halfWidth, la = ra.def.size.halfLength, wb = rb.def.size.halfWidth, lb = rb.def.size.halfLength;
  const cx = b.x - a.x, cz = b.z - a.z, reach = la + wa + lb + wb;
  if (cx * cx + cz * cz > reach * reach) return false;
  const sa = Math.sin(a.yaw), ca = Math.cos(a.yaw), sb = Math.sin(b.yaw), cb = Math.cos(b.yaw);
  // |cos| and |sin| of the angle between the cars.
  const c = Math.abs(sa * sb + ca * cb), s = Math.abs(sa * cb - ca * sb);
  const alongA = cx * sa + cz * ca, acrossA = cx * ca - cz * sa, alongB = cx * sb + cz * cb, acrossB = cx * cb - cz * sb;
  const d0 = la + lb * c + wb * s - Math.abs(alongA);
  const d1 = wa + lb * s + wb * c - Math.abs(acrossA);
  const d2 = lb + la * c + wa * s - Math.abs(alongB);
  const d3 = wb + la * s + wa * c - Math.abs(acrossB);
  const depth = Math.min(d0, d1, d2, d3);
  if (depth <= 1e-6) return false;

  let nx = 0, nz = 0, side = 0;
  if (depth === d0) { nx = sa; nz = ca; side = alongA; }
  else if (depth === d1) { nx = ca; nz = -sa; side = acrossA; }
  else if (depth === d2) { nx = sb; nz = cb; side = alongB; }
  else { nx = cb; nz = -sb; side = acrossB; }
  // Point from a to b.
  if (side < 0) { nx = -nx; nz = -nz; }

  // Share the push, then give whatever a wall refuses to the other car.
  const ax0 = a.x - (nx * depth) / 2, az0 = a.z - (nz * depth) / 2, bx0 = b.x + (nx * depth) / 2, bz0 = b.z + (nz * depth) / 2;
  a.x = ax0;
  a.z = az0;
  b.x = bx0;
  b.z = bz0;

  if (exchange) {
    const avx = sa * a.vf - ca * a.vr, avz = ca * a.vf + sa * a.vr;
    const bvx = sb * b.vf - cb * b.vr, bvz = cb * b.vf + sb * b.vr;
    const closing = (avx - bvx) * nx + (avz - bvz) * nz;
    crash.closing = closing;
    crash.nx = nx;
    crash.nz = nz;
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
  }
  collideWalls(a, track, ra.def.size);
  collideWalls(b, track, rb.def.size);
  const backA = (a.x - ax0) * nx + (a.z - az0) * nz, backB = (bx0 - b.x) * nx + (bz0 - b.z) * nz;
  if (backA > 0) {
    b.x += nx * backA;
    b.z += nz * backA;
    collideWalls(b, track, rb.def.size);
  } else if (backB > 0) {
    a.x -= nx * backB;
    a.z -= nz * backB;
    collideWalls(a, track, ra.def.size);
  }
  return true;
}
