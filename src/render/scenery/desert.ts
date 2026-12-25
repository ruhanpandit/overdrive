import { Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, Euler } from 'three';
import { PALETTE } from '../palette';
import { at, Builder, type Finish } from '../surface';
import { byCell, cornerProps } from './instances';
import type { SceneryContext } from './index';

export function buildDesert(ctx: SceneryContext): Group {
  const { placer, density } = ctx, { rng, track, ground } = placer, group = new Group();

  // Rock clusters: a big one with smaller ones leaning on it.
  const rocks: Matrix4[] = [];
  const rock = (x: number, z: number, r: number) => {
    const y = ground.heightAt(x, z);
    rocks.push(new Matrix4().compose(
      new Vector3(x, y + r * 0.2, z),
      new Quaternion().setFromEuler(new Euler(rng() * 0.6, rng() * 6.3, rng() * 0.6)),
      new Vector3(r * (0.8 + rng() * 0.4), r * (0.6 + rng() * 0.9), r * (0.8 + rng() * 0.4))));
  };
  const cluster = (x: number, z: number, r: number) => {
    rock(x, z, r * 0.62);
    for (let k = 0; k < 3; k++) {
      const a = rng() * 6.3, q = r * (0.14 + rng() * 0.16);
      rock(x + Math.cos(a) * (r - q), z + Math.sin(a) * (r - q), q);
    }
  };
  placer.along(20 / density, () => 4 + rng() * 16, () => 1.4 + rng() * 3.4, (s, r) => cluster(s.x, s.z, r));
  placer.along(48 / density, () => 26 + rng() * 45, () => 6 + rng() * 9, (s, r) => cluster(s.x, s.z, r));
  const geo = new IcosahedronGeometry(1, 1), p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    // Same offset for shared corners, so the faceted shape stays closed.
    const h = Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7) * 0.16;
    p.setXYZ(i, p.getX(i) * (1 + h), p.getY(i) * (1 + h), p.getZ(i) * (1 + h));
  }
  geo.computeVertexNormals();
  const stone = new MeshStandardMaterial({ color: 0x6d3a3c, roughness: 0.95, flatShading: true }), where = new Vector3();
  for (const cell of byCell(rocks, (m) => where.setFromMatrixPosition(m))) {
    const mesh = new InstancedMesh(geo, stone, cell.length);
    cell.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  // Marker pylons every 30 m, tall signs on the straights, and saguaro cacti.
  const b = new Builder();
  const post: Finish = { color: 0x1d1524, rough: 0.6, metal: 0.3 };
  const stride = Math.round(30 / track.ds);
  for (let i = 0; i < track.n; i += stride) for (const side of [-1, 1]) {
    const s = track.samples[i]!, d = side * (s.w / 2 + 1.7), x = s.x - s.tz * d, z = s.z + s.tx * d;
    if (ground.clearance(x, z) < 1.4) continue;
    const m = at(x, s.y, z, Math.atan2(s.tx, s.tz)), f: Finish = { color: side > 0 ? PALETTE.magenta : PALETTE.cyan, glow: 2.4 };
    b.box(0.3, 3.4, 0.3, post, m.clone().multiply(at(0, 1.2, 0)));
    b.box(0.34, 0.9, 0.34, f, m.clone().multiply(at(0, 2.5, 0)));
  }
  placer.along(190, () => 4.2, () => 2.4, (s) => {
    const t = track.samples[s.index]!, m = at(s.x, s.y, s.z, Math.atan2(-t.tx, -t.tz) - s.side * 0.25);
    b.box(0.35, 7, 0.35, post, m.clone().multiply(at(-1.7, 3, 0))).box(0.35, 7, 0.35, post, m.clone().multiply(at(1.7, 3, 0)));
    b.box(5, 2.8, 0.25, post, m.clone().multiply(at(0, 6.8, 0)));
    b.box(4.8, 0.12, 0.3, { color: PALETTE.cyan, glow: 2.4 }, m.clone().multiply(at(0, 8.1, 0)));
    b.box(4.8, 0.12, 0.3, { color: PALETTE.magenta, glow: 2.4 }, m.clone().multiply(at(0, 5.5, 0)));
    for (let k = 0; k < 3; k++) b.box(0.32, 1.5, 0.3, { color: PALETTE.amber, glow: 1.6 }, m.clone().multiply(at(-1.1 + k * 1.1, 6.8, 0.05, 0, 0, -0.5)));
  });
  const green: Finish = { color: 0x2c4a3e, rough: 0.9 };
  placer.along(34 / density, () => 4 + rng() * 26, () => 1.3, (s) => {
    const h = 3 + rng() * 3, m = at(s.x, s.y - 0.4, s.z, rng() * 6.3);
    b.cylinder(0.32, 0.4, h, 6, green, m.clone().multiply(at(0, h / 2, 0)));
    for (const side of [-1, 1]) {
      if (rng() < 0.25) continue;
      const y = h * (0.4 + rng() * 0.2), up = h * (0.25 + rng() * 0.15);
      b.cylinder(0.2, 0.22, 0.95, 5, green, m.clone().multiply(at(side * 0.55, y, 0, 0, 0, Math.PI / 2)));
      b.cylinder(0.18, 0.2, up, 5, green, m.clone().multiply(at(side * 0.95, y + up / 2 - 0.1, 0)));
    }
  });
  group.add(new Mesh(b.build(), ctx.surface));
  const fences = cornerProps(ctx, 'laserfence', 3, 8, 2.6);
  if (fences) group.add(fences);
  return group;
}
