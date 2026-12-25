import { Color, Group, IcosahedronGeometry, LineBasicMaterial, LineSegments, WireframeGeometry } from 'three';
import { at, Builder, type Finish } from '../surface';
import type { SceneryContext } from './index';
import type { InstanceSpot } from './instances';
import { Cells, hoop, instances, overRoad, roadside } from './shared';

const bark: Finish = { color: 0x1c1626, rough: 0.9 }, frame: Finish = { color: 0x24443f, rough: 0.4, metal: 0.4 };
const MINT = 0x4dffb0, LILAC = 0xb070ff, ROSE = 0xff6fc8;

/** Trunk, faceted crowns and hanging lanterns, about 10 m tall. */
function tree(crown: number, light: number, lean: number) {
  const b = new Builder(), leaf: Finish = { color: crown, rough: 0.85, glow: 0 }, under: Finish = { color: light, glow: 0.32 }, bulb: Finish = { color: light, glow: 2.6 };
  b.cylinder(0.28, 0.55, 5.4, 6, bark, at(lean * 0.3, 2.5, 0, 0, 0, -lean * 0.12));
  const ball = (x: number, y: number, z: number, r: number) => {
    b.geometry(new IcosahedronGeometry(r, 1), leaf, at(x, y, z, x + z));
    b.cylinder(r * 0.72, r * 0.3, r * 0.4, 8, under, at(x, y - r * 0.78, z));
  };
  ball(lean, 6.8, 0, 2.7);
  ball(lean + 1.9, 5.6, 1, 1.7);
  ball(lean - 1.7, 5.9, -1.1, 1.9);
  for (const [x, y, z] of [[1.9, 3.6, 1.2], [-1.6, 3.7, -0.9], [0.4, 3.9, -1.7]] as const) b.box(0.04, 1.1, 0.04, bark, at(lean + x, y + 0.6, z)).box(0.3, 0.42, 0.3, bulb, at(lean + x, y, z));
  return b.build();
}

/** A giant mushroom, 4 m tall. */
function mushroom(cap: number) {
  const b = new Builder();
  b.cylinder(0.22, 0.4, 3, 7, { color: 0xb9a8d8, rough: 0.7 }, at(0, 1.5, 0));
  b.cylinder(0.5, 1.7, 0.9, 9, { color: cap, rough: 0.5 }, at(0, 3.4, 0)).cylinder(1.68, 1.3, 0.16, 9, { color: cap, glow: 1.5 }, at(0, 2.88, 0));
  return b.build();
}

/** Botanical dome: glowing trees, giant mushrooms, and stretches of road under glass ribs. */
export function buildGarden(ctx: SceneryContext): Group {
  const { placer, density } = ctx, { rng } = placer, group = new Group(), cells = new Cells();
  const mint: Finish = { color: 0x2fe08c, glow: 1.25 }, lilac: Finish = { color: LILAC, glow: 2 };

  // Domes first, because they need the most room. Trees grow inside.
  const trees: InstanceSpot[][] = [[], [], []], caps: InstanceSpot[][] = [[], []];
  const grow = (x: number, z: number, size: number) => trees[Math.floor(rng() * 3)]!.push({ x, y: placer.ground.heightAt(x, z), z, yaw: rng() * 6.3, scale: size });
  const glass = new LineBasicMaterial({ color: new Color(0x7fffd8).multiplyScalar(0.75), transparent: true, opacity: 0.6 }), sphere = new IcosahedronGeometry(1, 3), wires = new WireframeGeometry(sphere);
  sphere.dispose();
  placer.along(210, () => 8, () => 24 + rng() * 14, (s, r) => {
    const dome = new LineSegments(wires, glass);
    dome.position.set(s.x, s.y - 1, s.z);
    dome.scale.setScalar(r);
    group.add(dome);
    const b = cells.at(s.x, s.z);
    b.cylinder(r * 1.02, r * 1.02, 1.6, 28, frame, at(s.x, s.y + 0.2, s.z)).cylinder(r * 1.03, r * 1.03, 0.2, 28, mint, at(s.x, s.y + 0.75, s.z));
    for (let k = 0; k < 9; k++) { const a = k * 2.4, q = r * 0.75 * Math.sqrt((k + 0.5) / 9); grow(s.x + Math.cos(a) * q, s.z + Math.sin(a) * q, 0.9 + rng() * 0.8); }
  });
  placer.along(13 / density, () => 1 + rng() * 6, () => 3.2, (s) => grow(s.x, s.z, 0.8 + rng() * 0.7));
  placer.along(20 / density, () => 14 + rng() * 40, () => 4, (s) => grow(s.x, s.z, 1 + rng() * 1.3));
  placer.along(12 / density, () => 0 + rng() * 9, () => 1.3, (s) => caps[Math.floor(rng() * 2)]!.push({ x: s.x, y: s.y - 0.1, z: s.z, yaw: rng() * 6.3, scale: 0.35 + rng() * 0.8 }));
  [tree(0x1f6a58, MINT, 0.3), tree(0x4a2f86, LILAC, -0.4), tree(0x7a2f68, ROSE, 0.1)].forEach((g, i) => group.add(instances(g, trees[i]!, ctx.surface)));
  [mushroom(0x2fd8c0), mushroom(0xe060ff)].forEach((g, i) => group.add(instances(g, caps[i]!, ctx.surface)));

  // Glass tunnels: close ribs for a stretch, then open sky.
  overRoad(ctx, 15, (m, half, s, k) => {
    if (k % 22 < 12) return;
    const b = cells.at(s.x, s.z), first = k % 22 === 12 || k % 22 === 21;
    hoop(b, m, half + 0.8, 11, 9, first ? 0.6 : 0.3, first ? 1.2 : 0.5, frame);
    hoop(b, m, half + 0.55, 10.7, 9, 0.12, 0.2, first ? lilac : mint);
  });
  roadside(ctx, 18, 1.3, (m, _s, side, k) => {
    const e = m.elements;
    cells.at(e[12]!, e[14]!).box(0.5, 1.1, 0.5, frame, m.clone().multiply(at(0, 0.3, 0))).box(0.42, 0.3, 0.42, (k + (side > 0 ? 1 : 0)) % 2 ? mint : lilac, m.clone().multiply(at(0, 1, 0)));
  });
  cells.addTo(group, ctx.surface);
  return group;
}
