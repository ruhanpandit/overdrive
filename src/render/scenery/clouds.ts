import { Group, Vector3 } from 'three';
import { PALETTE } from '../palette';
import { at, type Finish } from '../surface';
import type { SceneryContext } from './index';
import { airLane, Cells, hoop, overRoad, roadside, towers } from './shared';
import { Facade, type BuildingSpec } from './windows';

const pale: Finish = { color: 0x5a4c78, rough: 0.45, metal: 0.3 };

/** A road on pylons above the cloud deck, with the tops of towers rising through it. */
export function buildClouds(ctx: SceneryContext): Group {
  const { placer, density } = ctx, { rng, ground } = placer, group = new Group(), cells = new Cells();
  const cyan: Finish = { color: PALETTE.cyan, glow: 2.4 }, pink: Finish = { color: PALETTE.magenta, glow: 2.2 }, gold: Finish = { color: PALETTE.amber, glow: 2 };

  overRoad(ctx, 72, (m, half, s, k) => {
    const b = cells.at(s.x, s.z);
    // Pylon below, slender hoop above.
    b.box(5, 70, 5, pale, m.clone().multiply(at(0, -38, 0))).box(half * 2, 2.4, 6, pale, m.clone().multiply(at(0, -3.6, 0)));
    if (k % 2) return;
    hoop(b, m, half + 1, 13, 10, 0.7, 1.4, pale);
    hoop(b, m, half + 0.55, 12.55, 10, 0.16, 0.5, k % 4 ? cyan : pink);
  });
  roadside(ctx, 24, 1.1, (m, _s, side) => {
    const e = m.elements;
    cells.at(e[12]!, e[14]!).box(0.24, 2.6, 0.24, pale, m.clone().multiply(at(0, 0.6, 0))).box(0.3, 0.5, 0.3, side > 0 ? gold : cyan, m.clone().multiply(at(0, 2, 0)));
  });

  const boxes: BuildingSpec[] = [], rounds: BuildingSpec[] = [];
  const tower = (x: number, z: number, yaw: number, r: number, top: number) => {
    const round = rng() < 0.45, w = round ? r * 1.9 : r * 1.38, y = -64;
    (round ? rounds : boxes).push({ x, y, z, yaw, w, h: top - y, d: w, facade: [Facade.Grid, Facade.Bands, Facade.Fins, Facade.Chevron][Math.floor(rng() * 4)]!, seed: rng() });
    // Landing pad and beacon on the roof.
    const b = cells.at(x, z), f = rng() < 0.5 ? cyan : pink;
    b.cylinder(w * 0.62, w * 0.5, 1.6, 10, pale, at(x, top + 0.8, z)).cylinder(w * 0.63, w * 0.63, 0.25, 10, f, at(x, top + 1.25, z));
    b.box(0.3, 9, 0.3, pale, at(x, top + 6, z)).box(0.6, 0.6, 0.6, { color: PALETTE.red, glow: 3 }, at(x, top + 10.6, z));
  };
  placer.along(46 / density, () => 9 + rng() * 14, () => 8 + rng() * 5, (s, r) => tower(s.x, s.z, s.yaw, r, placer.track.samples[s.index]!.y + (rng() < 0.55 ? -14 - rng() * 12 : 14 + rng() * 40)));
  placer.along(60 / density, () => 60 + rng() * 110, () => 11 + rng() * 9, (s, r) => tower(s.x, s.z, s.yaw + rng(), r, -8 + rng() * 85));
  towers(group, boxes, rounds, 0.85);

  const { cx, cz } = ground.bounds;
  group.add(airLane(ctx, new Vector3(cx - 60, 58, cz), 0.35, 1500, 46, 38, cyan), airLane(ctx, new Vector3(cx - 40, 66, cz), 0.35 + Math.PI, 1500, 58, 30, gold), airLane(ctx, new Vector3(cx, 74, cz + 60), 1.9, 1600, 52, 44, pink));
  cells.addTo(group, ctx.surface);
  return group;
}
