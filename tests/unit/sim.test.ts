import { describe, expect, it } from 'vitest';
import { CARS } from '../../src/data/cars';
import { TRACKS } from '../../src/data/tracks';
import { CAR, RACE, SIM_DT, type CarParams, type Difficulty } from '../../src/data/tuning';
import { referenceBot, speedProfile } from '../../src/sim/ai';
import { createCar, idleInput, stepCar, WALL_MARGIN, type CarInput } from '../../src/sim/car';
import { Race, type RaceOptions } from '../../src/sim/race';
import { createRng } from '../../src/sim/rng';
import { buildTrack, type Track } from '../../src/sim/track';

const tracks = TRACKS.map((def) => ({ def, track: buildTrack(def.points) }));
/** A huge featureless pad: a circle so large that its walls are never reached. */
const pad = buildTrack(
  Array.from({ length: 24 }, (_, i) => {
    const a = (-i / 24) * Math.PI * 2;
    return [Math.cos(a) * 4000, Math.sin(a) * 4000, 0, 4000] as [number, number, number, number];
  }), 20);
const deg = (r: number) => (r * 180) / Math.PI;

function botLaps(track: Track, p: CarParams, laps: number) {
  const car = createCar(track), input = idleInput(), profile = speedProfile(track, p.latAccel * 0.85, 20, p.vTop);
  const times: number[] = [];
  let progress = 0, last = 0, t = 0;
  while (times.length < laps && t < 300) {
    const before = car.i;
    referenceBot(car, track, profile, input, p);
    stepCar(car, input, track, SIM_DT, p);
    t += SIM_DT;
    let d = car.i - before;
    if (d > track.n / 2) d -= track.n;
    if (d < -track.n / 2) d += track.n;
    progress += d;
    if (progress >= track.n * (times.length + 1)) { times.push(t - last); last = t; }
  }
  return { times, hits: car.hits };
}

function openGround(vf: number, input: Partial<CarInput>, seconds: number, setup?: (c: ReturnType<typeof createCar>) => void) {
  const c = createCar(pad);
  c.yaw = 0;
  c.vf = vf;
  setup?.(c);
  const full = { ...idleInput(), ...input };
  for (let t = 0; t < seconds; t += SIM_DT) stepCar(c, full, pad, SIM_DT, CAR);
  return c;
}

describe('1. port matches the reference', () => {
  const table: Record<string, number[]> = {
    'neon-city': [41.5, 41.99, 41.2, 42.78],
    'desert-run': [52.15, 52.73, 51.79, 53.7],
    'overdrive-oval': [32.13, 31.9, 32.43, 32.57],
  };
  // PHYSICS.md gives reference laps for the three original tracks only.
  it('covers the three original tracks', () => expect(tracks.filter((t) => table[t.def.id])).toHaveLength(3));
  for (const { def, track } of tracks.filter((t) => table[t.def.id])) {
    it(def.name, () => {
      CARS.forEach((car, i) => {
        const flying = botLaps(track, car.params, 2).times[1]!;
        expect(Math.abs(flying - table[def.id]![i]!), `${car.name} ${flying}`).toBeLessThan(0.1);
      });
    });
  }
});

describe('track layouts', () => {
  for (const { def, track } of tracks) it(`${def.name} has drivable bends, gentle slopes and room between its legs`, () => {
    const s = track.samples;
    let apart = Infinity;
    for (let i = 0; i < track.n; i += 2) for (let j = i + 1; j < track.n; j += 2) {
      if (Math.min(j - i, track.n - j + i) * track.ds > 150) apart = Math.min(apart, Math.hypot(s[i]!.x - s[j]!.x, s[i]!.z - s[j]!.z));
    }
    const radius = 1 / Math.max(...s.map((p) => Math.abs(p.k))), grade = Math.max(...s.map((p) => Math.abs(p.grade)));
    console.log(def.id, track.length.toFixed(0), 'radius', radius.toFixed(0), 'grade', (grade * 100).toFixed(1), 'apart', apart.toFixed(0), 'laps', CARS.map((c) => botLaps(track, c.params, 2).times[1]!.toFixed(2)).join(' '));
    expect(radius).toBeGreaterThan(30);
    expect(grade).toBeLessThan(0.08);
    expect(apart).toBeGreaterThan(60);
  });
});

describe('2. every car and track pair is clean over 3 laps', () => {
  for (const { def, track } of tracks) for (const car of CARS) {
    it(`${car.name} on ${def.name}`, () => {
      const r = botLaps(track, car.params, 3);
      expect(r.times).toHaveLength(3);
      expect(r.hits).toBe(0);
    });
  }
});

describe('3. performance figures', () => {
  it('reaches 100 km/h in 1.7 to 2.0 s', () => {
    const c = openGround(0, {}, 0), input = { ...idleInput(), throttle: 1 };
    let t = 0;
    while (c.vf < 100 / 3.6) { stepCar(c, input, pad, SIM_DT, CAR); t += SIM_DT; }
    expect(t).toBeGreaterThan(1.7);
    expect(t).toBeLessThan(2.0);
  });
  it('tops out within 1 m/s of 78', () => {
    expect(Math.abs(openGround(0, { throttle: 1 }, 40).vf - 78)).toBeLessThan(1);
  });
  it('boost lifts top speed to about 89.5 m/s and lasts 3 s', () => {
    const c = openGround(78, { throttle: 1, boost: true }, 2.9, (k) => { k.boost = 1; });
    expect(c.vf).toBeGreaterThan(88);
    expect(c.vf).toBeLessThan(91);
    expect(openGround(78, { throttle: 1, boost: true }, 3.05, (k) => { k.boost = 1; }).boost).toBe(0);
  });
});

it('4. positive steer turns right, which is -X when facing +Z', () => {
  expect(openGround(20, { throttle: 1, steer: 1 }, 1).x - openGround(20, { throttle: 1 }, 1).x).toBeLessThan(-2);
  expect(openGround(20, { throttle: 1, steer: -1 }, 1).x - openGround(20, { throttle: 1 }, 1).x).toBeGreaterThan(2);
});

describe('5. drifting', () => {
  for (const [v, grip, drift] of [[25, 66, 98], [40, 47, 67], [60, 35, 48]] as const) {
    it(`turns further than gripping from ${v} m/s and fills boost`, () => {
      const g = openGround(v, { throttle: 1, steer: 1 }, 1.5);
      const d = openGround(v, { throttle: 1, steer: 1, drift: true }, 1.5);
      expect(Math.abs(deg(-g.yaw) - grip)).toBeLessThan(3);
      expect(Math.abs(deg(-d.yaw) - drift)).toBeLessThan(3);
      expect(d.boost).toBeGreaterThan(0.2);
      expect(g.boost).toBe(0);
      expect(d.vf).toBeLessThan(g.vf);
    });
  }
});

function fuzz(track: Track, seed: number) {
  const rng = createRng(seed), c = createCar(track, Math.floor(rng() * track.n)), input = idleInput();
  let worst = -Infinity;
  for (let i = 0; i < 60 / SIM_DT; i++) {
    if (i % 30 === 0) {
      input.throttle = rng() < 0.8 ? rng() : 0;
      input.brake = rng() < 0.2 ? rng() : 0;
      input.steer = rng() * 2 - 1;
      input.drift = rng() < 0.4;
      input.boost = rng() < 0.4;
    }
    stepCar(c, input, track, SIM_DT, CAR, 4.9);
    worst = Math.max(worst, Math.abs(c.d) - (track.samples[c.i]!.w / 2 - WALL_MARGIN));
  }
  return { c, worst };
}

it('6. 60 random minutes stay finite and inside the walls', () => {
  for (let s = 0; s < 60; s++) {
    const { c, worst } = fuzz(tracks[s % 3]!.track, s);
    for (const v of [c.x, c.z, c.yaw, c.vf, c.vr, c.boost]) expect(Number.isFinite(v)).toBe(true);
    expect(worst).toBeLessThan(0.05);
  }
});

const options = (o: Partial<RaceOptions> = {}): RaceOptions =>
  ({ track: TRACKS[0]!, mode: 'race', playerCar: 'zenra', difficulty: 50, seed: 1, bot: true, ...o });

function run(o: Partial<RaceOptions>, seconds = 400) {
  const race = new Race(options(o)), idle = idleInput();
  race.start();
  for (let t = 0; t < seconds && race.cars.some((c) => c.lapsDone < race.laps); t += SIM_DT) race.step(SIM_DT, idle);
  return race;
}

it('7. the same seed and inputs give identical results', () => {
  expect(fuzz(tracks[0]!.track, 5).c).toEqual(fuzz(tracks[0]!.track, 5).c);
  const key = (r: Race) => JSON.stringify(r.cars.map((c) => [c.car, c.progress, c.finishTime, c.bestLap]));
  expect(key(run({ seed: 9, laps: 1 }))).toBe(key(run({ seed: 9, laps: 1 })));
  expect(key(run({ seed: 9, laps: 1 }))).not.toBe(key(run({ seed: 10, laps: 1 })));
});

describe('8. track layouts', () => {
  for (const { def, track } of tracks) {
    it(def.name, () => {
      const { samples: s, n, ds } = track;
      expect(Math.hypot(s[0]!.x - s[n - 1]!.x, s[0]!.z - s[n - 1]!.z)).toBeLessThan(ds * 1.1);
      expect(1 / Math.max(...s.map((q) => Math.abs(q.k)))).toBeGreaterThan(30);
      expect(Math.max(...s.map((q) => Math.abs(q.grade)))).toBeLessThan(0.08);
      let nearest = Infinity;
      for (let i = 0; i < n; i += 2) for (let j = i + 1; j < n; j += 2) {
        const along = Math.min(j - i, n - j + i) * ds;
        if (along > 150) nearest = Math.min(nearest, Math.hypot(s[i]!.x - s[j]!.x, s[i]!.z - s[j]!.z));
      }
      expect(nearest).toBeGreaterThan(60);
    });
  }
});

describe('9. six-car races', () => {
  for (const { def } of tracks) {
    it(`${def.name}: everyone finishes, and stronger rivals are faster`, () => {
      const mean: Record<string, number> = {};
      for (const difficulty of [0, 25, 50, 75, 100] as Difficulty[]) {
        const race = run({ track: def, difficulty });
        for (const r of race.cars) {
          expect(r.lapsDone, `${r.name} ${difficulty}`).toBeGreaterThanOrEqual(3);
          expect(r.resets, `${r.name} ${difficulty} stuck`).toBe(0);
          expect(r.nextCheckpoint - 1, `${r.name} checkpoints`).toBe(Math.floor(r.progress / race.checkpointGap));
        }
        expect([...race.cars].map((c) => c.position).sort()).toEqual([1, 2, 3, 4, 5, 6]);
        const rivals = race.cars.filter((c) => !c.isPlayer);
        mean[difficulty] = rivals.reduce((a, r) => a + r.bestLap, 0) / rivals.length;
        console.log(def.id, difficulty, rivals.map((r) => `${r.def.id} ${r.bestLap.toFixed(2)} h${r.car.hits}`).join('  '));
      }
      // 25, 50 and 75 are the reference's Easy, Normal and Hard.
      for (const [slow, fast] of [[0, 25], [25, 50], [50, 75], [75, 100]] as const) expect(mean[fast]!, `${fast} against ${slow}`).toBeLessThan(mean[slow]!);
    });
  }
});

it('strong rivals are a real challenge: the reference driver only matches strength 25 to 50', () => {
  // The old top strength was slower than this driver plus its own traffic. Strength 100 must now beat it clearly.
  for (const { def, track } of tracks) {
    const reference = botLaps(track, CARS[0]!.params, 2).times[1]!, best = (difficulty: Difficulty) => run({ track: def, difficulty }).cars.slice(1).reduce((a, r) => Math.min(a, r.bestLap), Infinity);
    expect(best(100), def.name).toBeLessThan(reference * 0.95);
    expect(best(0), def.name).toBeGreaterThan(reference * 1.05);
  }
});

describe('10. laps', () => {
  it('starts behind the line with no lap credit, last on the grid', () => {
    const race = new Race(options());
    expect(race.cars.every((c) => c.progress < 0)).toBe(true);
    expect(race.player.position).toBe(6);
    race.start();
    for (let i = 0; i < 6 / SIM_DT; i++) race.step(SIM_DT, idleInput());
    expect(race.player.progress).toBeGreaterThan(0);
    expect(race.player.lapsDone).toBe(0);
  });
  it('gives nothing for reversing over the line and driving back', () => {
    const race = new Race(options({ mode: 'trial', bot: false }));
    const p = race.player, go = (i: Partial<CarInput>, until: () => boolean) => {
      for (let t = 0; t < 40 && !until(); t += SIM_DT) race.step(SIM_DT, { ...idleInput(), ...i });
      expect(until()).toBe(true);
    };
    race.start();
    go({ throttle: 0.5 }, () => p.progress > 6);
    for (let k = 0; k < 3; k++) {
      go({ brake: 1 }, () => p.progress < -6);
      go({ throttle: 0.5 }, () => p.progress > 6);
    }
    expect(p.lapsDone).toBe(0);
    expect(p.nextCheckpoint).toBe(1);
  });
  it('warns when driving backwards and recovers a stuck car', () => {
    const race = new Race(options({ mode: 'trial', bot: false })), p = race.player;
    race.start();
    for (let t = 0; t < 6; t += SIM_DT) race.step(SIM_DT, { ...idleInput(), brake: 1 });
    expect(p.wrongWay).toBeGreaterThan(1.5);
    p.car.vf = 0;
    p.car.yaw += Math.PI / 2;
    for (let t = 0; t < 12 && !p.resets; t += SIM_DT) race.step(SIM_DT, { ...idleInput(), throttle: 1 });
    expect(p.resets).toBe(1);
    expect(p.car.vf).toBeGreaterThan(6);
  });
  it('estimates times for rivals still running', () => {
    const race = new Race(options({ laps: 1, difficulty: 25 }));
    race.start();
    race.cars[1]!.car.vf = 0;
    for (let t = 0; t < 120 && race.phase !== 'finished'; t += SIM_DT) race.step(SIM_DT, idleInput());
    for (const r of race.cars) {
      expect(r.finishTime).toBeGreaterThan(20);
      if (r.estimated) expect(r.finishTime).toBeGreaterThan(race.player.finishTime);
    }
  });
});

describe('legal racing', () => {
  /** Follows the player's own grid lane flat out, `late` seconds after the lights. */
  const start = (def: (typeof TRACKS)[number], difficulty: number, late: number) => {
    const race = new Race({ track: def, playerCar: 'zenra', difficulty, seed: 1, mode: 'race' }), t = race.track, input = idleInput();
    const was = new Map<number, number>(), cutIn: string[] = [];
    race.start();
    while (race.time < 5) {
      const { car: c, params: p } = race.player, look = 8 + c.vf * 0.35, s = t.samples[(c.i + Math.round(look / t.ds)) % t.n]!;
      const e = Math.atan2(s.x - s.tz * RACE.gridSide - c.x, s.z + s.tx * RACE.gridSide - c.z) - c.yaw;
      input.steer = Math.max(-1, Math.min(1, -(2 * c.vf * Math.sin(e)) / look / Math.max(0.05, Math.min(c.vf / p.minRadius, p.latAccel / Math.max(c.vf, 1)) || 1)));
      input.throttle = race.time >= late ? 1 : 0;
      race.step(SIM_DT, input);
      for (const r of race.cars) if (!r.isPlayer) {
        const gap = (r.progress - race.player.progress) * t.ds, side = Math.abs(r.car.d - c.d), before = was.get(r.index) ?? side;
        // Ahead or alongside. Dropping in behind somebody is fair.
        if (gap > -4.8 && gap < 9 && side < 2.1 && before >= 2.1) cutIn.push(`${def.id} at ${difficulty}: ${r.name}, ${gap.toFixed(1)} m ahead`);
        was.set(r.index, side);
      }
    }
    return cutIn;
  };
  for (const def of TRACKS) it(`${def.name}: nobody cuts across a player who holds their lane off the line`, () => {
    for (const difficulty of [0, 25, 50, 75, 100]) for (const late of [0, 0.25]) expect(start(def, difficulty, late)).toEqual([]);
  });
  it('rivals do not drive into each other', () => {
    for (const def of TRACKS) {
      const race = new Race({ track: def, playerCar: 'zenra', difficulty: 75, seed: 3, mode: 'race', laps: 2, bot: true });
      let touching = 0;
      race.start();
      for (let t = 0; t < 45; t += SIM_DT) {
        race.step(SIM_DT, idleInput());
        for (const a of race.cars) for (const b of race.cars) if (a.index < b.index && !a.isPlayer && Math.abs(a.progress - b.progress) * race.track.ds < 4.4 && Math.abs(a.car.d - b.car.d) < 1.95) touching += SIM_DT;
      }
      expect(touching, def.id).toBeLessThan(0.25);
    }
  });
});
