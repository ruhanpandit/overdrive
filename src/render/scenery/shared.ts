import { type BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, type Vector3 } from 'three';
import type { Sample } from '../../sim/track';
import { at, Builder, type Finish, type SurfaceMaterial } from '../surface';
import type { PropModel } from '../models';
import type { SceneryContext } from './index';
import { modelInstances, type InstanceSpot } from './instances';
import { buildingMesh, unitBox, unitCylinder, windowMaterial, type BuildingSpec } from './windows';

const CELL = 260;

/** One builder per map cell, so scenery behind the camera is culled in blocks. */
export class Cells {
  private readonly cells = new Map<string, Builder>();

  at(x: number, z: number): Builder {
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    let b = this.cells.get(key);
    if (!b) this.cells.set(key, (b = new Builder()));
    return b;
  }

  addTo(group: Group, surface: SurfaceMaterial): void {
    for (const b of this.cells.values()) if (!b.empty) group.add(new Mesh(b.build(), surface));
  }
}

/** Offers a frame just outside each wall. Local +Z runs along the road, and the road lies toward `side` on X. */
export function roadside(ctx: SceneryContext, every: number, gap: number, use: (m: Matrix4, s: Sample, side: number, k: number) => void): void {
  const { track, ground } = ctx.placer, stride = Math.max(1, Math.round(every / track.ds));
  for (let i = 0, k = 0; i < track.n; i += stride, k++) for (const side of [-1, 1]) {
    const s = track.samples[i]!, d = side * (s.w / 2 + gap), x = s.x - s.tz * d, z = s.z + s.tx * d;
    if (ground.clearance(x, z) < gap - 0.4) continue;
    use(at(x, s.y, z, Math.atan2(s.tx, s.tz)), s, side, k);
  }
}

/** Offers a frame on the centreline for things that span the road. The start gantry keeps its space. */
export function overRoad(ctx: SceneryContext, every: number, use: (m: Matrix4, half: number, s: Sample, k: number) => void): void {
  const { track } = ctx.placer, count = Math.max(1, Math.round(track.length / every));
  for (let k = 1; k < count; k++) {
    const s = track.samples[Math.round((k / count) * track.n)]!;
    use(at(s.x, s.y, s.z, Math.atan2(s.tx, s.tz)), s.w / 2 + 2.2, s, k);
  }
}

/** A hoop over the road from `from` to PI - `from` radians, made of straight bars. */
export function hoop(b: Builder, m: Matrix4, rx: number, ry: number, bars: number, thick: number, deep: number, f: Finish, from = 0, base = 0): void {
  for (let k = 0; k < bars; k++) {
    const a0 = from + ((Math.PI - from * 2) * k) / bars, a1 = from + ((Math.PI - from * 2) * (k + 1)) / bars;
    const x0 = Math.cos(a0) * rx, y0 = Math.sin(a0) * ry + base, x1 = Math.cos(a1) * rx, y1 = Math.sin(a1) * ry + base;
    b.box(Math.hypot(x1 - x0, y1 - y0) + thick * 0.5, thick, deep, f, m.clone().multiply(at((x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0))));
  }
}

/** Instances of a shape made here, freed with the scene. */
export function instances(geometry: BufferGeometry, spots: InstanceSpot[], surface: SurfaceMaterial): Group {
  const g = modelInstances({ geometry } as PropModel, spots, surface);
  g.children.forEach((c) => { c.userData.sharedGeometry = false; });
  if (!spots.length) geometry.dispose();
  return g;
}

export function towers(group: Group, boxes: BuildingSpec[], rounds: BuildingSpec[], brightness = 1, colors?: [number, number]): void {
  if (boxes.length) group.add(buildingMesh(unitBox(), windowMaterial(brightness, colors), boxes, false));
  if (rounds.length) group.add(buildingMesh(unitCylinder(), windowMaterial(brightness, colors), rounds, true));
}

/** A lane of flying vehicles, drawn as one looping row of lights. */
export function airLane(ctx: SceneryContext, from: Vector3, yaw: number, length: number, spacing: number, speed: number, f: Finish): InstancedMesh {
  const b = new Builder().box(1.5, 0.5, 4.2, { color: 0x14121d, rough: 0.4, metal: 0.5 }).box(1.2, 0.16, 0.5, f, at(0, 0, 2)).box(1.4, 0.16, 0.3, { color: 0xff3040, glow: 2.5 }, at(0, 0, -2.1));
  const count = Math.floor(length / spacing), mesh = new InstancedMesh(b.build(), ctx.surface, count), m = new Matrix4();
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, m.makeTranslation(Math.sin(i * 7.3) * 3, Math.sin(i * 3.1) * 2, (i - count / 2) * spacing));
  mesh.frustumCulled = false;
  mesh.position.copy(from);
  mesh.rotation.y = yaw;
  ctx.onFrame((t) => {
    const d = (t * speed) % spacing;
    mesh.position.set(from.x + Math.sin(yaw) * d, from.y, from.z + Math.cos(yaw) * d);
  });
  return mesh;
}
