import { Group, IcosahedronGeometry, Mesh, Vector3 } from 'three';
import { PALETTE } from '../palette';
import { at, Builder, type Finish } from '../surface';
import type { SceneryContext } from './index';
import type { InstanceSpot } from './instances';
import { airLane, Cells, hoop, instances, overRoad, roadside } from './shared';

const hull: Finish = { color: 0x8790a8, rough: 0.45, metal: 0.35 }, dark: Finish = { color: 0x1c2030, rough: 0.5, metal: 0.5 }, panel: Finish = { color: 0x14306a, rough: 0.2, metal: 0.6 };

/** A station in open space: ribs over the road, modules with solar wings, a turning hub and drifting rock. */
export function buildOrbit(ctx: SceneryContext): Group {
  const { placer, density } = ctx, { rng, ground, track } = placer, group = new Group(), cells = new Cells();
  const cyan: Finish = { color: PALETTE.cyan, glow: 2.4 }, pale: Finish = { color: 0xdfeaff, glow: 1.9 }, amber: Finish = { color: PALETTE.amber, glow: 2.2 }, windows: Finish = { color: PALETTE.windowBlue, glow: 1.2 };

  overRoad(ctx, 52, (m, half, s, k) => {
    const b = cells.at(s.x, s.z);
    hoop(b, m, half + 1.6, 12, 10, 1.1, k % 4 ? 1.2 : 4, hull, -0.25, 1);
    hoop(b, m, half + 0.95, 11.35, 10, 0.18, 0.4, k % 4 ? pale : cyan, -0.25, 1);
  });
  roadside(ctx, 20, 0.9, (m, _s, side) => {
    const e = m.elements;
    cells.at(e[12]!, e[14]!).box(0.5, 0.5, 1.6, dark, m.clone().multiply(at(0, 0.6, 0))).box(0.3, 0.14, 1.2, side > 0 ? amber : cyan, m.clone().multiply(at(0, 0.92, 0)));
  });

  // Modules hang level with the road or a little below it.
  placer.along(88 / density, () => 6 + rng() * 14, () => 17, (s) => {
    const b = cells.at(s.x, s.z), m = at(s.x, track.samples[s.index]!.y - 7 + rng() * 12, s.z, s.yaw + Math.PI / 2);
    const lay = m.clone().multiply(at(0, 0, 0, 0, Math.PI / 2));
    b.cylinder(3.6, 3.6, 17, 12, hull, lay).cylinder(3.7, 3.7, 0.5, 12, cyan, lay.clone().multiply(at(0, 5, 0))).cylinder(3.7, 3.7, 1, 12, windows, lay.clone().multiply(at(0, -3, 0))).cylinder(2, 3.6, 2.4, 12, dark, lay.clone().multiply(at(0, 9.7, 0)));
    b.box(1, 24, 1, dark, m.clone().multiply(at(0, 11, 0)));
    for (const x of [-1, 1]) for (let k = 0; k < 2; k++) {
      const wing = m.clone().multiply(at(x * 7.6, 12 + k * 7.6, 0, 0, 0.5));
      b.box(12.6, 6.4, 0.2, panel, wing).box(12.8, 0.14, 0.26, pale, wing.clone().multiply(at(0, 3.25, 0)));
      for (let q = -2; q <= 2; q++) b.box(0.1, 6.4, 0.26, dark, wing.clone().multiply(at(q * 2.5, 0, 0)));
    }
  });

  // The hub, joined to the road by nothing but light.
  const { cx, cz } = ground.bounds, r = Math.min(95, ground.clearance(cx, cz) * 0.45), spin = new Builder(), n = 36;
  for (let q = 0; q < n; q++) {
    const a = (q / n) * Math.PI * 2, w = (Math.PI * 2 * r) / n + 0.8, m = at(Math.cos(a) * r, 0, Math.sin(a) * r, -a);
    spin.box(9, 11, w, q % 6 ? hull : dark, m).box(9.3, 1.5, w * 0.8, windows, m.clone().multiply(at(0, 1.8, 0))).box(9.3, 0.5, w, cyan, m.clone().multiply(at(0, -4.4, 0)));
    if (q % 6 === 0) spin.box(r, 3, 3, hull, at((Math.cos(a) * r) / 2, 0, (Math.sin(a) * r) / 2, -a));
  }
  const wheel = new Mesh(spin.build(), ctx.surface);
  wheel.rotation.set(0.22, 0, 0.12);
  wheel.position.set(cx, 22, cz);
  ctx.onFrame((t) => { wheel.rotation.y = t * 0.05; });
  group.add(wheel);
  const axle = new Builder();
  axle.cylinder(9, 9, 70, 14, hull, at(cx, 22, cz)).cylinder(9.2, 9.2, 2, 14, windows, at(cx, 42, cz)).cylinder(9.2, 9.2, 2, 14, amber, at(cx, 0, cz)).cylinder(2, 9, 12, 14, dark, at(cx, 63, cz)).box(0.6, 40, 0.6, dark, at(cx, 88, cz)).box(1.6, 1.6, 1.6, { color: PALETTE.red, glow: 3 }, at(cx, 108, cz));
  group.add(new Mesh(axle.build(), ctx.surface));

  const rocks: InstanceSpot[] = [];
  for (let k = 0; k < 90 * density; k++) {
    const a = rng() * 6.3, d = 560 + rng() * 700;
    rocks.push({ x: cx + Math.cos(a) * d, y: -140 + rng() * 260, z: cz + Math.sin(a) * d, yaw: rng() * 6.3, scale: 4 + rng() ** 3 * 34 });
  }
  const stone = new Builder().geometry(new IcosahedronGeometry(1, 1), { color: 0x4a4658, rough: 0.95 }, at(0, 0, 0, 0, 0, 0)).build(), p = stone.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const h = 1 + Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7) * 0.18; p.setXYZ(i, p.getX(i) * h * 1.3, p.getY(i) * h * 0.8, p.getZ(i) * h); }
  stone.computeVertexNormals();
  stone.computeBoundingSphere();
  group.add(instances(stone, rocks, ctx.surface));
  group.add(airLane(ctx, new Vector3(cx, 62, cz), 0.8, 1800, 70, 50, pale), airLane(ctx, new Vector3(cx, -46, cz), 2.5, 1800, 85, 42, cyan));
  cells.addTo(group, ctx.surface);
  return group;
}
