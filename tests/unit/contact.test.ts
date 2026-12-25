import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARS } from '../../src/data/cars';
import { TRACKS } from '../../src/data/tracks';
import { SIM_DT } from '../../src/data/tuning';
import { idleInput } from '../../src/sim/car';
import { Race, type RaceCar } from '../../src/sim/race';

type P = [number, number];
/** The car's outline on the ground, as drawn. */
function outline(r: RaceCar): P[] {
  const { halfWidth: w, halfLength: l } = r.def.size, s = Math.sin(r.car.yaw), c = Math.cos(r.car.yaw);
  return ([[w, l], [-w, l], [-w, -l], [w, -l]] as P[]).map(([a, b]) => [r.car.x + s * b + c * a, r.car.z + c * b - s * a]);
}
/** How far two outlines cut into each other, in metres. Written separately from the game's own check. */
function overlap(a: RaceCar, b: RaceCar): number {
  const A = outline(a), B = outline(b);
  let least = Infinity;
  for (const q of [A, B]) for (let i = 0; i < 4; i++) {
    const u = q[i]!, v = q[(i + 1) % 4]!, len = Math.hypot(v[0] - u[0], v[1] - u[1]), nx = (v[1] - u[1]) / len, nz = (u[0] - v[0]) / len;
    const span = (o: P[]) => { const d = o.map((p) => p[0] * nx + p[1] * nz); return [Math.min(...d), Math.max(...d)] as const; };
    const [a0, a1] = span(A), [b0, b1] = span(B);
    least = Math.min(least, a1 - b0, b1 - a0);
  }
  return Math.max(0, least);
}

const make = (cars = 'zenra', seed = 1) => {
  const race = new Race({ track: TRACKS[2]!, mode: 'race', playerCar: cars, difficulty: 75, seed, bot: true });
  race.start();
  return race;
};

describe('car contact', () => {
  it('hitboxes match the converted models', () => {
    const report = JSON.parse(readFileSync('tools/reports/converted.json', 'utf8')) as Record<string, { min: number[]; max: number[] }>;
    for (const c of CARS) {
      const m = report[`car_${c.id}`]!;
      expect(Math.abs(c.size.halfLength - m.max[1]!), c.name).toBeLessThan(0.03);
      expect(c.size.halfWidth).toBeGreaterThanOrEqual(m.max[0]! - 0.01);
      expect(c.size.halfWidth).toBeLessThan(m.max[0]! + 0.15);
    }
  });

  it('two cars never end a step inside each other, from any side or angle', () => {
    let worst = 0;
    for (const id of CARS.map((c) => c.id)) for (let k = 0; k < 400; k++) {
      const race = make(id), a = race.cars[0]!, b = race.cars[1 + (k % 5)]!;
      race.phase = 'racing';
      const ang = k * 2.399, d = 0.6 + (k % 20) * 0.2;
      Object.assign(a.car, { x: 0, z: 0, yaw: 0, vf: 40, i: 125 });
      Object.assign(b.car, { x: Math.cos(ang) * d, z: Math.sin(ang) * d, yaw: (k % 9 - 4) * 0.35, vf: 20, i: 125 });
      race.step(SIM_DT, idleInput());
      worst = Math.max(worst, overlap(a, b));
    }
    console.log('worst overlap, placed', worst.toFixed(3));
    expect(worst).toBeLessThan(0.02);
  });

  it('cars stay solid through full races', () => {
    let worst = 0, touching = 0;
    for (const track of TRACKS) for (const seed of [1, 2, 3]) {
      const race = new Race({ track, mode: 'race', playerCar: CARS[seed]!.id, difficulty: 75, seed, bot: true, laps: 2 }), idle = idleInput();
      race.start();
      for (let t = 0; t < 130; t += SIM_DT) {
        race.step(SIM_DT, idle);
        for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
          const p = race.cars[i]!, q = race.cars[j]!;
          if (Math.hypot(p.car.x - q.car.x, p.car.z - q.car.z) > 6) continue;
          const o = overlap(p, q);
          if (o > 0.001) touching++;
          worst = Math.max(worst, o);
        }
      }
    }
    console.log('worst overlap, racing', worst.toFixed(3), 'overlapping steps', touching);
    expect(worst).toBeLessThan(0.1);
  });

  it('a rear-end hit slows the car behind and pushes the one in front, without passing through', () => {
    const race = make(), a = race.cars[0]!, b = race.cars[1]!;
    race.phase = 'racing';
    race.bot = false;
    Object.assign(a.car, { x: 0, z: 0, yaw: 0, vf: 75, i: 125 });
    Object.assign(b.car, { x: 0.5, z: 8, yaw: 0, vf: 15, i: 129 });
    for (let t = 0; t < 0.5; t += SIM_DT) { race.step(SIM_DT, idleInput()); expect(overlap(a, b)).toBeLessThan(0.02); }
    expect(b.car.z).toBeGreaterThan(a.car.z);
    expect(b.car.vf).toBeGreaterThan(30);
    expect(a.car.vf).toBeLessThan(60);
  });
});
