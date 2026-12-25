import { expect, it } from 'vitest';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { TRACKS } from '../../src/data/tracks';
import { SIM_DT } from '../../src/data/tuning';
import { idleInput } from '../../src/sim/car';
import { Race } from '../../src/sim/race';

it('a sim step with six cars creates no objects or arrays', () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc') as () => void;
  const race = new Race({ track: TRACKS[0]!, mode: 'race', playerCar: 'zenra', difficulty: 50, damage: 'realistic', seed: 1, bot: true, laps: 50 });
  const input = idleInput();
  race.start();
  for (let i = 0; i < 40_000; i++) race.step(SIM_DT, input);
  let best = Infinity;
  for (let round = 0; round < 5; round++) {
    gc();
    const before = process.memoryUsage().heapUsed;
    for (let i = 0; i < 5000; i++) race.step(SIM_DT, input);
    best = Math.min(best, (process.memoryUsage().heapUsed - before) / 5000);
  }
  console.log('bytes per step', best.toFixed(1));
  // Heap profiling attributes the ~97 bytes to V8 boxing a handful of floating-point fields. The smallest
  // object with one field is 16 bytes plus that number, so one per car would push this past the limit.
  expect(best).toBeLessThan(150);
});
