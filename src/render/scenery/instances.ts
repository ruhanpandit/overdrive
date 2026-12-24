import { InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import type { PropModel } from '../models';
import type { SurfaceMaterial } from '../surface';

export interface InstanceSpot { x: number; y: number; z: number; yaw: number; scale: number }

/** Instances one converted model. Its colours are baked into vertex attributes at load. */
export function modelInstances(model: PropModel, spots: InstanceSpot[], surface: SurfaceMaterial): InstancedMesh {
  const mesh = new InstancedMesh(model.geometry, surface, spots.length);
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0);
  spots.forEach((s, i) => mesh.setMatrixAt(i, m.compose(new Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.yaw), new Vector3(s.scale, s.scale, s.scale))));
  mesh.computeBoundingSphere();
  mesh.userData.sharedGeometry = true;
  return mesh;
}
