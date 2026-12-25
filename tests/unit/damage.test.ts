import { describe, expect, it } from 'vitest';
import { TRACKS } from '../../src/data/tracks';
import { SIM_DT, type DamageLevel } from '../../src/data/tuning';
import { idleInput, type CarInput } from '../../src/sim/car';
import { validate } from '../../src/save/storage';
import { Race } from '../../src/sim/race';

const make = (damage?: DamageLevel) => {
  const race = new Race({ track: TRACKS[2]!, mode: 'race', playerCar: 'zenra', difficulty: 50, seed: 1, damage });
  race.phase = 'racing';
  return race;
};
const go = (race: Race, seconds: number, input: Partial<CarInput> = {}) => { for (let t = 0; t < seconds; t += SIM_DT) race.step(SIM_DT, { ...idleInput(), ...input }); };
/** Drives straight at the right-hand wall. */
const ram = (level: DamageLevel, vf: number, angle: number) => {
  const race = make(level), p = race.player;
  Object.assign(p.car, { x: 0, z: 0, yaw: -angle, vf, i: 125 });
  go(race, 0.8);
  return p;
};

it('saves from before the 0 to 100 scale keep their difficulty', () => {
  const load = (difficulty: unknown) => validate({ version: 1, last: { track: 'neon-city', car: 'zenra', difficulty } }).last.difficulty;
  expect(['easy', 'normal', 'hard', 85, 400, null].map(load)).toEqual([25, 50, 75, 85, 50, 50]);
});

describe('damage', () => {
  it('is off unless asked for', () => {
    const p = ram('off', 60, 1);
    expect(p.damage).toEqual({ front: 0, rear: 0, left: 0, right: 0 });
    expect(p.params).toEqual(p.def.params);
  });

  it('a hard crash hurts, more on Realistic than on Light, and costs speed, drive and grip', () => {
    const light = ram('light', 60, 1.2), full = ram('realistic', 60, 1.2);
    expect(light.damage.front).toBeGreaterThan(0.2);
    expect(full.damage.front).toBeGreaterThan(light.damage.front * 1.5);
    for (const k of ['vTop', 'accel', 'latAccel'] as const) {
      expect(light.params[k]).toBeLessThan(light.def.params[k]);
      expect(full.params[k]).toBeLessThan(light.params[k]);
    }
    expect(full.params.vTop).toBeGreaterThan(full.def.params.vTop * 0.69);
  });

  it('brushing a wall is free', () => {
    expect(ram('realistic', 60, 0.05).damage).toEqual({ front: 0, rear: 0, left: 0, right: 0 });
  });

  it('marks the side that was hit, and the bent side pulls that way', () => {
    const p = ram('realistic', 70, 0.35);
    expect(p.damage.right).toBeGreaterThan(0.1);
    expect(p.damage.right).toBeGreaterThan(p.damage.left);
    expect(p.wear.pull).toBeGreaterThan(0);
  });

  it('ramming hurts the nose of the car behind and the tail of the one in front, once', () => {
    const race = make('realistic'), a = race.player, b = race.cars[1]!;
    Object.assign(a.car, { x: 0, z: 0, yaw: 0, vf: 70, i: 125 });
    Object.assign(b.car, { x: 0, z: 8, yaw: 0, vf: 20, i: 129 });
    go(race, 0.4, { throttle: 1 });
    expect(a.damage.front).toBeGreaterThan(0.3);
    expect(b.damage.rear).toBeGreaterThan(0.3);
    // A 50 m/s closing speed is shared, so neither car is wrecked by a single hit.
    expect(a.damage.front).toBeLessThan(0.7);
    expect(a.damage.rear + b.damage.front).toBeLessThan(0.15);
  });

  it('Off repairs the car mid-race', () => {
    const race = make('realistic'), p = race.player;
    Object.assign(p.car, { x: 0, z: 0, yaw: -1.2, vf: 60, i: 125 });
    go(race, 0.5);
    expect(p.wear.speed).toBeLessThan(1);
    race.setDamage('off');
    expect(p.params).toEqual(p.def.params);
  });

  for (const track of TRACKS) it(`${track.name}: Realistic races still finish without rivals wrecking each other`, () => {
    for (const level of [50, 100]) for (const seed of [1, 2]) {
      const race = new Race({ track, mode: 'race', playerCar: 'goliath', difficulty: level, seed, damage: 'realistic', bot: true }), idle = idleInput();
      race.start();
      for (let t = 0; t < 400 && race.cars.some((c) => c.lapsDone < 3); t += SIM_DT) race.step(SIM_DT, idle);
      const hurt = race.cars.map((r) => Math.max(...Object.values(r.damage)));
      console.log(track.id, level, hurt.map((h) => h.toFixed(2)).join(' '), 'resets', race.cars.reduce((a, r) => a + r.resets, 0));
      expect(race.cars.every((c) => c.lapsDone >= 3 && c.resets === 0)).toBe(true);
      expect(hurt.reduce((a, h) => a + h, 0) / 6).toBeLessThan(0.35);
    }
  });
});
