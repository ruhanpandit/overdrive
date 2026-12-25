import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3,
} from 'three';

/** Window layouts, taken from the team's renders. */
export const enum Facade { Grid, Bands, Chevron, Fins, Crowd }

export interface BuildingSpec {
  x: number; y: number; z: number; yaw: number;
  w: number; h: number; d: number;
  facade: Facade;
  seed: number;
}

/** Windows are computed per pixel from the instance size, so every tower keeps square windows. */
export function windowMaterial(brightness = 1, [first, second] = [0xf06cf0, 0x9fe8ff]): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0x0b0813, roughness: 0.5, metalness: 0.3 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uPink = { value: new Color(first).multiplyScalar(0.72 * brightness) };
    s.uniforms.uBlue = { value: new Color(second).multiplyScalar(0.72 * brightness) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aDim; attribute float aFacade; attribute float aRound;
        varying vec3 vP; varying vec3 vN; varying vec4 vDim; varying float vFacade; varying float vRound;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vP = position * aDim.xyz; vN = normal; vDim = aDim; vFacade = aFacade; vRound = aRound;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP; varying vec3 vN; varying vec4 vDim; varying float vFacade; varying float vRound;
        uniform vec3 uPink, uBlue;
        float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        // Box-filtered coverage of a periodic slot, so distant windows fade to an average instead of shimmering.
        float slot(float x, float duty) {
          float w = max(fwidth(x), 1e-4);
          float f = fract(x);
          float hard = smoothstep(0.0, w, f - (0.5 - duty * 0.5)) * (1.0 - smoothstep(0.0, w, f - (0.5 + duty * 0.5) + w));
          return mix(hard, duty, smoothstep(0.35, 0.9, w));
        }`)
      .replace('#include <emissivemap_fragment>', `
        if (abs(vN.y) < 0.6) {
          float y = vP.y;
          float perimeter = vRound > 0.5 ? 3.14159 * vDim.x : (abs(vN.x) > abs(vN.z) ? vDim.z : vDim.x);
          float u = vRound > 0.5 ? (atan(vP.z / vDim.z, vP.x / vDim.x) / 6.28318 + 0.5) * perimeter
                                 : (abs(vN.x) > abs(vN.z) ? vP.z : vP.x) + perimeter * 0.5;
          float face = vRound > 0.5 ? 0.0 : floor(atan(vN.z, vN.x) * 0.6366 + 4.5);
          float lit = 0.0; vec3 tint = uBlue; float seed = vDim.w;
          float cap = step(4.0, y) * step(y, vDim.y - 2.0);
          if (vFacade < 0.5) {
            float cell = 3.4 + seed * 2.2; float cols = max(2.0, floor(perimeter / cell));
            vec2 q = vec2(u / perimeter * cols, y / (cell * 1.15)); vec2 id = floor(q);
            lit = slot(q.x, 0.52) * slot(q.y, 0.5);
            float r = hh(id + seed * 91.0 + face * 13.0);
            tint = mix(uBlue, uPink, step(0.5, r)); lit *= step(0.1, fract(r * 7.13));
          } else if (vFacade < 1.5) {
            float cols = max(3.0, floor(perimeter / 1.9));
            vec2 q = vec2(u / perimeter * cols, y / 4.6); vec2 id = floor(q);
            lit = slot(q.x, 0.74) * slot(q.y, 0.46);
            float r = hh(id + seed * 57.0 + face * 7.0);
            tint = mix(uBlue, uPink, step(0.48, r));
          } else if (vFacade < 2.5) {
            float zig = abs(fract(u / perimeter) - 0.5) * perimeter * 0.32;
            float q = (y + zig) / 7.0;
            lit = slot(q, 0.55);
            tint = mix(uBlue, uPink, step(0.5, fract(floor(q) * 0.5)));
          } else if (vFacade < 3.5) {
            float cols = max(4.0, floor(perimeter / 1.1));
            vec2 q = vec2(u / perimeter * cols, y / 7.5);
            lit = slot(q.x, 0.42) * slot(q.y, 0.62);
            tint = mix(uBlue, uPink, step(0.5, hh(vec2(floor(q.x), seed + face))));
          }
          totalEmissiveRadiance += tint * lit * cap;
        }`);
  };
  m.customProgramCacheKey = () => 'windows';
  return m;
}

/** Unit shapes with their base at y = 0. */
export function unitBox(): BufferGeometry {
  return new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
}
export function unitCylinder(sides = 20): BufferGeometry {
  return new CylinderGeometry(0.5, 0.5, 1, sides).translate(0, 0.5, 0).toNonIndexed();
}

export function buildingMesh(geometry: BufferGeometry, material: MeshStandardMaterial, specs: BuildingSpec[], round: boolean): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, specs.length);
  const dim = new Float32Array(specs.length * 4), facade = new Float32Array(specs.length), rounds = new Float32Array(specs.length).fill(round ? 1 : 0);
  const q = new Quaternion(), up = new Vector3(0, 1, 0), m = new Matrix4();
  specs.forEach((b, i) => {
    mesh.setMatrixAt(i, m.compose(new Vector3(b.x, b.y, b.z), q.setFromAxisAngle(up, b.yaw), new Vector3(b.w, b.h, b.d)));
    dim.set([b.w, b.h, b.d, b.seed], i * 4);
    facade[i] = b.facade;
  });
  geometry.setAttribute('aDim', new InstancedBufferAttribute(dim, 4));
  geometry.setAttribute('aFacade', new InstancedBufferAttribute(facade, 1));
  geometry.setAttribute('aRound', new InstancedBufferAttribute(rounds, 1));
  mesh.computeBoundingSphere();
  return mesh;
}
