import { Group } from 'three';
import { PALETTE } from '../palette';
import { at, Builder, type Finish } from '../surface';
import type { SceneryContext } from './index';
import type { InstanceSpot } from './instances';
import { Cells, instances, overRoad, roadside } from './shared';

const white: Finish = { color: 0x9fb4cc, rough: 0.5, metal: 0.1 }, dark: Finish = { color: 0x1a2436, rough: 0.5, metal: 0.4 };

/** A cluster of leaning ice blades, about 6 m tall. */
function shard(seed: number) {
  const b = new Builder();
  for (let k = 0; k < 5; k++) {
    const a = k * 1.9 + seed, h = 6 - k * 0.85, r = 0.95 - k * 0.1, d = k ? 1.3 : 0;
    const f: Finish = { color: k % 2 ? 0x8fd4f0 : 0x6ab4e0, rough: 0.12, metal: 0.15 };
    const m = at(Math.cos(a) * d, 0, Math.sin(a) * d, a, 0, k ? -0.32 : 0.08);
    b.cylinder(r * 0.72, r, h * 0.7, 5, f, m.clone().multiply(at(0, h * 0.35 - 0.6, 0))).cylinder(0.02, r * 0.72, h * 0.4, 5, f, m.clone().multiply(at(0, h * 0.9 - 0.6, 0)));
  }
  b.cylinder(0.2, 1.7, 0.5, 6, { color: 0x40e0ff, glow: 0.55 }, at(0, 0.1, 0));
  return b.build();
}

/** Research station on the ice: radar domes, dishes and blades of ice under an aurora. */
export function buildPolar(ctx: SceneryContext): Group {
  const { placer, density } = ctx, { rng } = placer, group = new Group(), cells = new Cells();
  const cyan: Finish = { color: 0x5ff0ff, glow: 2.2 }, red: Finish = { color: PALETTE.red, glow: 3 };

  placer.along(150, () => 7, () => 9, (s) => {
    const b = cells.at(s.x, s.z), m = at(s.x, s.y, s.z, s.yaw);
    b.cylinder(6, 6.6, 6, 12, dark, m.clone().multiply(at(0, 2, 0))).cylinder(6.1, 6.1, 0.3, 12, cyan, m.clone().multiply(at(0, 4.6, 0)));
    for (let k = 0; k < 4; k++) b.box(1.6, 1, 0.2, { color: PALETTE.windowBlue, glow: 1.3 }, m.clone().multiply(at(-3 + k * 2, 2.6, 5.9)));
    // Radome as stacked rings.
    let r0 = 6;
    for (let k = 1; k <= 6; k++) { const a = (k / 6) * (Math.PI / 2), r1 = Math.max(0.05, Math.cos(a) * 6.8), h = (Math.sin(a) - Math.sin(((k - 1) / 6) * (Math.PI / 2))) * 7; b.cylinder(r1, r0, h, 12, white, m.clone().multiply(at(0, 5 + Math.sin(((k - 1) / 6) * (Math.PI / 2)) * 7 + h / 2, 0))); r0 = r1; }
    b.box(0.2, 5, 0.2, dark, m.clone().multiply(at(0, 14, 0))).box(0.45, 0.45, 0.45, red, m.clone().multiply(at(0, 16.6, 0)));
  });
  // Dishes all listen to the same patch of sky.
  placer.along(75 / density, () => 14 + rng() * 45, () => 7, (s) => {
    const b = cells.at(s.x, s.z), m = at(s.x, s.y, s.z), tilt = m.clone().multiply(at(0, 9, 0, 0.7, 0.75));
    b.cylinder(0.6, 1.3, 9, 8, dark, m.clone().multiply(at(0, 4, 0)));
    b.cylinder(6.2, 3.6, 1.5, 14, white, tilt.clone().multiply(at(0, 1.6, 0))).cylinder(3.6, 0.8, 1, 14, white, tilt.clone().multiply(at(0, 0.4, 0))).cylinder(6.3, 6.3, 0.16, 14, cyan, tilt.clone().multiply(at(0, 2.15, 0)));
    b.box(0.16, 5, 0.16, dark, tilt.clone().multiply(at(0, 4, 0))).box(0.5, 0.5, 0.5, red, tilt.clone().multiply(at(0, 6.4, 0)));
  });
  const ice: InstanceSpot[][] = [[], [], []];
  const put = (x: number, y: number, z: number, scale: number) => ice[Math.floor(rng() * 3)]!.push({ x, y, z, yaw: rng() * 6.3, scale });
  placer.along(15 / density, () => 1 + rng() * 9, () => 2.4, (s) => put(s.x, s.y, s.z, 0.45 + rng() * 0.6));
  placer.along(30 / density, () => 18 + rng() * 70, () => 7, (s) => put(s.x, s.y, s.z, 1.4 + rng() * 2.2));
  ice.forEach((spots, i) => group.add(instances(shard(i * 2.1), spots, ctx.surface)));

  overRoad(ctx, 170, (m, half, s) => {
    const b = cells.at(s.x, s.z);
    for (const side of [-1, 1]) b.box(1.2, 12, 1.2, white, m.clone().multiply(at(side * half, 5, 0))).box(0.14, 9, 0.14, cyan, m.clone().multiply(at(side * (half - 0.65), 5.5, -0.65)));
    b.box(half * 2 + 1.2, 1.3, 1.2, white, m.clone().multiply(at(0, 10.8, 0))).box(half * 2, 0.16, 0.16, cyan, m.clone().multiply(at(0, 10.1, -0.6)));
    for (let k = -2; k <= 2; k++) b.box(0.3, 0.9, 0.3, red, m.clone().multiply(at(k * 2.4, 11.9, 0)));
  });
  roadside(ctx, 26, 1.6, (m, _s, _side, k) => {
    const e = m.elements, b = cells.at(e[12]!, e[14]!);
    b.box(0.22, 3.2, 0.22, dark, m.clone().multiply(at(0, 1.1, 0))).box(0.34, 0.6, 0.34, k % 4 ? cyan : red, m.clone().multiply(at(0, 2.7, 0)));
  });
  cells.addTo(group, ctx.surface);
  return group;
}
