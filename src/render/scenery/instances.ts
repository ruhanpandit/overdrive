import { Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { PropModel } from '../models';
import type { SceneryContext } from './index';
import type { SurfaceMaterial } from '../surface';

/** Rows of a small prop along the outside of the walls at every corner. Nothing if the model is missing. */
export function cornerProps(ctx: SceneryContext, name: string, height: number, spacing: number, gap: number): Group | null {
  const model = ctx.models.props[name], { track, ground } = ctx.placer;
  if (!model) return null;
  const spots: InstanceSpot[] = [], stride = Math.max(1, Math.round(spacing / track.ds)), scale = height / model.height;
  for (let i = 0; i < track.n; i += stride) {
    const s = track.samples[i]!;
    if (Math.abs(s.k) < 1 / 140) continue;
    // Curvature is positive for left turns, so the outside is to the right.
    const d = Math.sign(s.k) * (s.w / 2 + gap), x = s.x - s.tz * d, z = s.z + s.tx * d;
    if (ground.clearance(x, z) < gap - 0.3) continue;
    spots.push({ x, y: Math.max(s.y - 0.1, ground.heightAt(x, z)), z, yaw: Math.atan2(s.tx, s.tz) + Math.PI / 2, scale });
  }
  return spots.length ? modelInstances(model, spots, ctx.surface) : null;
}

export interface InstanceSpot { x: number; y: number; z: number; yaw: number; scale: number }

const CELL = 260;

/** Splits spots into map cells, so whatever is behind the camera is culled as a block. */
export function byCell<T>(items: T[], at: (item: T) => { x: number; z: number }): T[][] {
  const cells = new Map<string, T[]>();
  for (const item of items) {
    const { x, z } = at(item), key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, cell = cells.get(key);
    if (cell) cell.push(item); else cells.set(key, [item]);
  }
  return [...cells.values()];
}

/** Instances one converted model. Its colours are baked into vertex attributes at load. */
export function modelInstances(model: PropModel, spots: InstanceSpot[], surface: SurfaceMaterial): Group {
  const group = new Group(), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0);
  for (const cell of byCell(spots, (s) => s)) {
    const mesh = new InstancedMesh(model.geometry, surface, cell.length);
    cell.forEach((s, i) => mesh.setMatrixAt(i, m.compose(new Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.yaw), new Vector3(s.scale, s.scale, s.scale))));
    mesh.computeBoundingSphere();
    mesh.userData.sharedGeometry = true;
    group.add(mesh);
  }
  return group;
}
