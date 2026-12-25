import { Color, Group, Mesh, PlaneGeometry } from 'three';
import { at, Builder, type Finish } from '../surface';
import { glowMaterial } from '../trackView';
import type { SceneryContext } from './index';
import { Cells, hoop, overRoad, roadside, towers } from './shared';
import { Facade, type BuildingSpec } from './windows';

const iron: Finish = { color: 0x1b1416, rough: 0.5, metal: 0.5 }, copper: Finish = { color: 0x6a3020, rough: 0.35, metal: 0.6 };
const HOT = 0xff5a1c;

/** Underground plant: ribs over the road, pipes along it, and a live core in the middle of the lap. */
export function buildReactor(ctx: SceneryContext): Group {
  const { placer, density } = ctx, { rng, ground } = placer, group = new Group(), cells = new Cells();
  const hot: Finish = { color: HOT, glow: 2.4 }, pale: Finish = { color: 0xffd9a0, glow: 2 };

  const { cx, cz } = ground.bounds, r = Math.min(30, ground.clearance(cx, cz) - 14);
  placer.claim(cx, cz, r + 6);
  const y = ground.heightAt(cx, cz);
  const core = new Builder();
  core.cylinder(r, r * 1.15, 14, 20, iron, at(cx, y + 7, cz)).cylinder(r * 0.42, r * 0.42, 130, 16, { color: HOT, glow: 1.4 }, at(cx, y + 78, cz)).cylinder(r * 1.02, r * 1.02, 0.7, 20, hot, at(cx, y + 13, cz));
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; core.box(2.4, 130, 2.4, iron, at(cx + Math.cos(a) * r * 0.62, y + 70, cz + Math.sin(a) * r * 0.62, -a)); }
  group.add(new Mesh(core.build(), ctx.surface));
  // Containment rings ride up and down the column.
  for (let k = 0; k < 5; k++) {
    const b = new Builder(), n = 16;
    for (let q = 0; q < n; q++) { const a = (q / n) * Math.PI * 2; b.box(3, 2.6, r * 0.42, iron, at(Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95, -a)).box(0.3, 0.5, r * 0.4, q % 2 ? hot : pale, at(Math.cos(a) * (r * 0.95 + 1.6), 0, Math.sin(a) * (r * 0.95 + 1.6), -a)); }
    const ring = new Mesh(b.build(), ctx.surface);
    ctx.onFrame((t) => { ring.position.set(cx, y + 32 + k * 20 + Math.sin(t * 0.7 + k * 1.3) * 5, cz); ring.rotation.y = t * (k % 2 ? 0.25 : -0.2); });
    group.add(ring);
  }
  const halo = glowMaterial(new Color(HOT), 0.16);
  for (const a of [0, Math.PI / 3, (Math.PI * 2) / 3]) for (const flip of [0, Math.PI]) {
    const card = new Mesh(new PlaneGeometry(r * 7, 190), halo);
    card.position.set(cx, y + 70, cz);
    card.rotation.y = a + flip;
    group.add(card);
  }

  overRoad(ctx, 40, (m, half, s, k) => {
    const b = cells.at(s.x, s.z), f = k % 3 ? hot : pale;
    hoop(b, m, half + 1.4, 12.5, 8, 1.5, 2.2, iron, 0, -1);
    hoop(b, m, half + 0.6, 11.7, 8, 0.2, 0.7, f, 0, -1);
  });
  // Pipes in short straight lengths, close enough to blur past.
  roadside(ctx, 8, 1.5, (m, _s, side, k) => {
    const e = m.elements, b = cells.at(e[12]!, e[14]!);
    for (const [h, d, f] of [[1.5, 0.7, copper], [2.4, 0.5, iron]] as const) b.cylinder(d / 2, d / 2, 8.7, 6, f, m.clone().multiply(at(-side * 0.3, h, 0, 0, Math.PI / 2)));
    if (k % 3 === 0) b.box(0.4, 3.2, 0.4, iron, m.clone().multiply(at(-side * 0.3, 1.2, 0))).box(0.9, 0.16, 0.9, hot, m.clone().multiply(at(-side * 0.3, 2.9, 0)));
  });
  placer.along(30 / density, () => 3 + rng() * 6, () => 6 + rng() * 4, (s, q) => {
    const b = cells.at(s.x, s.z), h = 16 + rng() * 26;
    b.cylinder(q * 0.85, q * 0.85, h, 12, rng() < 0.4 ? copper : iron, at(s.x, s.y + h / 2 - 1, s.z)).cylinder(q * 0.5, q * 0.85, 3, 12, iron, at(s.x, s.y + h + 0.5, s.z));
    for (let k = 1; k < h / 8; k++) b.cylinder(q * 0.87, q * 0.87, 0.35, 12, k % 2 ? hot : pale, at(s.x, s.y + k * 8, s.z));
  });
  // The cavern: a ring of dark blocks with service lights.
  const boxes: BuildingSpec[] = [];
  placer.along(26 / density, () => 30 + rng() * 60, () => 13 + rng() * 8, (s, q) => boxes.push({ x: s.x, y: s.y - 8, z: s.z, yaw: s.yaw, w: q * 1.38, h: 60 + rng() * 90, d: q * 1.38, facade: rng() < 0.6 ? Facade.Fins : Facade.Bands, seed: rng() }));
  towers(group, boxes, [], 0.4, [0xff7a30, 0xffc890]);
  cells.addTo(group, ctx.surface);
  return group;
}
