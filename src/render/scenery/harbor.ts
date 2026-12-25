import { Group } from 'three';
import { PALETTE } from '../palette';
import { at, type Finish } from '../surface';
import type { SceneryContext } from './index';
import { Cells, roadside, towers } from './shared';
import { Facade, type BuildingSpec } from './windows';

const steel: Finish = { color: 0x18202a, rough: 0.5, metal: 0.4 };
const BOXES = [0x1d4a55, 0x5a2a34, 0x24305e, 0x6a4a1e, 0x4a1f55, 0x2b3440];

/** Container port: stacks and lamps by the road, cranes reaching over it, ships in the water beyond. */
export function buildHarbor(ctx: SceneryContext): Group {
  const { placer, density } = ctx, { rng } = placer, group = new Group(), cells = new Cells();
  const cyan: Finish = { color: PALETTE.cyan, glow: 2.2 }, amber: Finish = { color: PALETTE.amber, glow: 2.6 }, red: Finish = { color: PALETTE.red, glow: 3 };

  placer.along(175, () => 9, () => 9, (s) => {
    const b = cells.at(s.x, s.z), m = at(s.x, s.y, s.z, s.yaw);
    for (const x of [-7, 7]) {
      for (const z of [-5, 5]) b.box(1.2, 36, 1.2, steel, m.clone().multiply(at(x, 17, z)));
      b.box(0.9, 0.9, 11, steel, m.clone().multiply(at(x, 13, 0))).box(0.9, 1.4, 11, steel, m.clone().multiply(at(x, 34, 0)));
      b.box(0.14, 30, 0.14, amber, m.clone().multiply(at(x, 18, 5.7)));
      // The boom hangs far above the road.
      b.box(1, 1.6, 74, steel, m.clone().multiply(at(x * 0.35, 36, 12))).box(0.16, 0.16, 72, cyan, m.clone().multiply(at(x * 0.35 + Math.sign(x) * 0.6, 35.3, 12)));
    }
    b.box(15, 1.4, 1.4, steel, m.clone().multiply(at(0, 34, 5))).box(15, 1.4, 1.4, steel, m.clone().multiply(at(0, 34, -5)));
    b.box(4, 3, 4, steel, m.clone().multiply(at(0, 33, 16))).box(3.6, 0.9, 0.1, { color: PALETTE.windowBlue, glow: 1.6 }, m.clone().multiply(at(0, 33, 18.05)));
    b.box(0.6, 0.6, 0.6, red, m.clone().multiply(at(0, 37.4, 48)));
  });

  const stack = (x: number, y: number, z: number, yaw: number, high: number) => {
    const b = cells.at(x, z);
    for (let row = 0; row < 2; row++) {
      const n = Math.max(1, high - Math.floor(rng() * 2));
      for (let k = 0; k < n; k++) {
        const m = at(x, y, z, yaw).multiply(at((row - 0.5) * 2.7, 1.3 + k * 2.65, (rng() - 0.5) * 0.7)), color = BOXES[Math.floor(rng() * BOXES.length)]!;
        b.box(2.45, 2.55, 11.4, { color, rough: 0.6, metal: 0.2 }, m);
        if (rng() < 0.45) b.box(2.5, 0.1, 11.45, rng() < 0.5 ? cyan : { color: PALETTE.windowPink, glow: 1.8 }, m.clone().multiply(at(0, 1.1, 0)));
      }
    }
  };
  // Long sides face the road.
  placer.along(15, () => 0.5 + rng() * 2, () => 6.4, (s) => stack(s.x, s.y, s.z, s.yaw + Math.PI / 2, 1 + Math.floor(rng() * 4)));
  placer.along(24 / density, () => 17 + rng() * 8, () => 6.4, (s) => stack(s.x, s.y, s.z, s.yaw + (rng() < 0.7 ? Math.PI / 2 : 0), 2 + Math.floor(rng() * 4)));

  roadside(ctx, 30, 1.9, (m, _s, side) => {
    const e = m.elements, b = cells.at(e[12]!, e[14]!);
    b.box(0.24, 9, 0.24, steel, m.clone().multiply(at(0, 4, 0))).box(2.6, 0.18, 0.4, steel, m.clone().multiply(at(side * 1.2, 8.5, 0)));
    b.box(1.6, 0.08, 0.3, amber, m.clone().multiply(at(side * 1.6, 8.38, 0)));
  });

  // Ships lie parallel to the quay.
  placer.along(230, () => 58 + rng() * 25, () => 40, (s) => {
    const b = cells.at(s.x, s.z), m = at(s.x, -3, s.z, s.yaw + Math.PI / 2), hull: Finish = { color: 0x141a26, rough: 0.5, metal: 0.3 };
    b.box(17, 11, 62, hull, m.clone().multiply(at(0, 5, 0))).box(11, 9, 12, hull, m.clone().multiply(at(0, 6.5, 34, Math.PI / 4)));
    b.box(17.2, 0.3, 62.2, cyan, m.clone().multiply(at(0, 8.4, 0)));
    b.box(14, 13, 7, hull, m.clone().multiply(at(0, 16, -25)));
    for (let k = 0; k < 3; k++) b.box(14.2, 0.9, 7.2, { color: k % 2 ? PALETTE.windowPink : PALETTE.windowBlue, glow: 1.2 }, m.clone().multiply(at(0, 13.5 + k * 3, -25)));
    for (let z = -16; z < 26; z += 12) for (let x = -5.4; x < 6; x += 2.7) {
      const n = 1 + Math.floor(rng() * 4);
      b.box(2.5, n * 2.6, 11.4, { color: BOXES[Math.floor(rng() * BOXES.length)]!, rough: 0.6 }, m.clone().multiply(at(x, 10.5 + n * 1.3, z)));
    }
  });

  // The city glows across the water.
  const boxes: BuildingSpec[] = [], rounds: BuildingSpec[] = [];
  placer.along(60 / density, () => 190 + rng() * 170, () => 15 + rng() * 9, (s, r) => {
    if (placer.ground.clearance(s.x, s.z) < 130) return;
    const round = rng() < 0.3, w = round ? r * 1.9 : r * 1.38;
    (round ? rounds : boxes).push({ x: s.x, y: -8, z: s.z, yaw: s.yaw, w, h: 60 + rng() * 120, d: w, facade: rng() < 0.5 ? Facade.Grid : Facade.Bands, seed: rng() });
  });
  towers(group, boxes, rounds, 0.9);
  cells.addTo(group, ctx.surface);
  return group;
}
