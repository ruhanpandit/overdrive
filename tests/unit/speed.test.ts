import { expect, it } from 'vitest';
import { CARS } from '../../src/data/cars';
import { CAR, SIM_DT } from '../../src/data/tuning';
import { shownSpeed } from '../../src/ui/speed';

const mph = (v: number) => shownSpeed(v) * 2.23694;

it('the speedometer always rises with speed, without a jump', () => {
  expect(shownSpeed(0)).toBe(0);
  for (let v = 0.1; v < 100; v += 0.1) {
    const step = shownSpeed(v) - shownSpeed(v - 0.1);
    expect(step).toBeGreaterThan(0);
    expect(step).toBeLessThan(0.16);
  }
});

it('every car reads like a GT3 car flat out, and stays under 200 mph on boost', () => {
  for (const { params: p } of CARS) {
    expect(mph(p.vTop)).toBeGreaterThan(160);
    expect(mph(p.vTop)).toBeLessThan(188);
    expect(mph(p.vTop * p.boostTopMul)).toBeGreaterThan(mph(p.vTop) + 5);
    expect(mph(p.vTop * p.boostTopMul)).toBeLessThan(200);
  }
});

it('shows 60 mph after 2.5 to 3.5 s', () => {
  let v = 0, t = 0;
  while (mph(v) < 60) { v += CAR.accel * (1 - (v / CAR.vTop) ** 2) * SIM_DT; t += SIM_DT; }
  expect(t).toBeGreaterThan(2.5);
  expect(t).toBeLessThan(3.5);
});
