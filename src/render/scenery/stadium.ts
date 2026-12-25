import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3,
} from 'three';
import { PALETTE } from '../palette';
import { at, Builder, type Finish } from '../surface';
import { glowMaterial } from '../trackView';
import type { SceneryContext } from './index';

const concrete: Finish = { color: 0x1a1a2a, rough: 0.7, metal: 0.1 };

export function buildStadium(ctx: SceneryContext): Group {
  const { placer, colors, density } = ctx, { track, ground } = placer, group = new Group();
  const point = (i: number, d: number, y: number) => {
    const s = track.samples[((i % track.n) + track.n) % track.n]!;
    return new Vector3(s.x - s.tz * d, s.y + y, s.z + s.tx * d);
  };
  // The infield is whichever side holds the centre of the map.
  const s0 = track.samples[0]!, { cx, cz } = ground.bounds;
  const out = (cx - s0.x) * -s0.tz + (cz - s0.z) * s0.tx > 0 ? -1 : 1;

  // Tiered stands around the outside, with gaps between blocks.
  const stands = new Builder(), crowd: number[] = [], crowdUv: number[] = [];
  const block = 26, seg = 4;
  for (let i = 0; i + block <= track.n; i += block) {
    const tiers = i % (block * 3) === 0 ? 9 : 7;
    for (let j = i; j < i + block - 3; j += seg) {
      const j1 = Math.min(j + seg, i + block - 3);
      for (let t = 0; t < tiers; t++) {
        const s = track.samples[j]!, base = s.w / 2 + 9 + t * 3.2, y = 1.4 + t * 2.1;
        const a = point(j, out * base, y), b = point(j1, out * base, y), c = point(j1, out * (base + 3.2), y), d = point(j, out * (base + 3.2), y);
        const a0 = point(j, out * base, y - 2.1), b0 = point(j1, out * base, y - 2.1);
        if (out < 0) stands.quad(a, b, c, d, concrete).quad(a0, b0, b, a, concrete);
        else stands.quad(a, d, c, b, concrete).quad(a0, a, b, b0, concrete);
        // Crowd card standing on each step.
        const e = point(j, out * (base + 1.5), y), f = point(j1, out * (base + 1.5), y);
        const len = e.distanceTo(f), u = j * track.ds;
        const q = [e, f, f.clone().setY(f.y + 1.5), e, f.clone().setY(f.y + 1.5), e.clone().setY(e.y + 1.5)];
        const uv = [[u, 0], [u + len, 0], [u + len, 1.5], [u, 0], [u + len, 1.5], [u, 1.5]];
        q.forEach((p, k) => { crowd.push(p.x, p.y, p.z); crowdUv.push(uv[k]![0]!, uv[k]![1]! + t * 10); });
      }
      // Light ribbon along the roof edge.
      const s = track.samples[j]!, base = s.w / 2 + 9 + tiers * 3.2, y = tiers * 2.1 + 1;
      const glow: Finish = { color: (i / block) % 2 ? PALETTE.cyan : PALETTE.magenta, glow: 2.2 };
      const a = point(j, out * base, y), b = point(j1, out * base, y);
      const a1 = a.clone().setY(a.y + 0.5), b1 = b.clone().setY(b.y + 0.5);
      if (out < 0) stands.quad(a, b, b1, a1, glow); else stands.quad(a, a1, b1, b, glow);
      const a2 = point(j, out * (base + 0.3), -1), b2 = point(j1, out * (base + 0.3), -1);
      if (out < 0) stands.quad(b2, a2, a1, b1, concrete); else stands.quad(b2, b1, a1, a2, concrete);
    }
  }
  group.add(new Mesh(stands.build(), ctx.surface));
  const people = crowdMesh(crowd, crowdUv, ctx);
  people.name = 'crowd';
  group.add(people);

  // Catch fence above the outer wall.
  const fence: number[] = [], fenceUv: number[] = [];
  for (let i = 0; i < track.n; i += 2) {
    const s = track.samples[i]!, d = out * (s.w / 2 + 0.5), a = point(i, d, 0.8), b = point(i + 2, d, 0.8);
    const a1 = point(i, d - out * 0.6, 4.6), b1 = point(i + 2, d - out * 0.6, 4.6), u = i * track.ds, u1 = u + 2 * track.ds;
    fence.push(...[a, b, b1, a, b1, a1].flatMap((p) => [p.x, p.y, p.z]));
    fenceUv.push(u, 0, u1, 0, u1, 3.8, u, 0, u1, 3.8, u, 3.8);
  }
  group.add(fenceMesh(fence, fenceUv));

  // Floodlight towers: emissive heads with glow cards, no real lights.
  const towers = new Builder(), cards: Matrix4[] = [];
  for (let k = 0; k < 14; k++) {
    const i = Math.round((k + 0.5) * (track.n / 14)), s = track.samples[i % track.n]!, d = -out * (s.w / 2 + 7), p = point(i, d, 0);
    if (ground.clearance(p.x, p.z) < 5) continue;
    const m = at(p.x, p.y, p.z, Math.atan2(out * -s.tz, out * s.tx));
    towers.box(0.7, 26, 0.7, concrete, m.clone().multiply(at(0, 12.5, 0)));
    towers.box(8.4, 4.2, 0.6, concrete, m.clone().multiply(at(0, 26, 0.2, 0, 0.35)));
    for (let r = 0; r < 2; r++) for (let q = 0; q < 5; q++) {
      towers.box(1.2, 1.2, 0.2, { color: 0xe8f2ff, glow: 4 }, m.clone().multiply(at(-3.2 + q * 1.6, 25.1 + r * 1.8, 0.35 + 0.33 * (1 - r) + 0.25, 0, 0.35)));
    }
    cards.push(m.clone().multiply(at(0, 26, 1.4)));
  }
  group.add(new Mesh(towers.build(), ctx.surface));
  const glow = new InstancedMesh(new PlaneGeometry(26, 20), glowMaterial(new Color(0xbcd4ff), 0.28), cards.length);
  cards.forEach((m, i) => glow.setMatrixAt(i, m));
  glow.computeBoundingSphere();
  group.add(glow);

  // Infield: the emblem painted at full size, ringed by light bars.
  if (ctx.emblem) {
    const mat = new MeshBasicMaterial({ map: ctx.emblem, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    mat.color.setScalar(0.75);
    const logo = new Mesh(new PlaneGeometry(70, 218), mat);
    logo.rotation.x = -Math.PI / 2;
    logo.position.set(cx, 0.1, cz);
    group.add(logo);
  }
  const infield = new Builder();
  placer.along(40 / density, () => 9, () => 2, (s) => {
    const m = at(s.x, s.y, s.z, s.yaw);
    infield.box(6, 2.6, 0.5, concrete, m.clone().multiply(at(0, 1.3, 0)));
    infield.box(5.6, 0.16, 0.1, { color: PALETTE.amber, glow: 2 }, m.clone().multiply(at(0, 2.3, 0.3)));
    infield.box(5.6, 0.9, 0.08, { color: s.index % 2 ? PALETTE.windowPink : PALETTE.windowBlue, glow: 0.9 }, m.clone().multiply(at(0, 1.3, 0.28)));
  }, [-out]);
  if (!infield.empty) group.add(new Mesh(infield.build(), ctx.surface));
  void colors;
  return group;
}

function flat(pos: number[], uv: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.computeVertexNormals();
  return g;
}

/** Rows of silhouettes with a scatter of phone lights. */
function crowdMesh(pos: number[], uv: number[], ctx: SceneryContext): Mesh {
  const m = new MeshStandardMaterial({ color: 0x191627, roughness: 1, side: DoubleSide });
  const time = { value: 0 };
  ctx.onFrame((t) => { time.value = t; });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vC; uniform float uTime;
        float ch(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
      .replace('#include <color_fragment>', `
        float row = floor(vC.y / 10.0), y = vC.y - row * 10.0, x = vC.x / 0.62 + row * 0.37;
        float id = floor(x), r = ch(vec2(id, row)), px = fract(x) - 0.5;
        float far = smoothstep(0.3, 1.0, fwidth(x));
        float bob = 0.06 * sin(uTime * (5.0 + r * 3.0) + r * 40.0);
        float body = step(abs(px), 0.36) * step(y, 0.85 + r * 0.2 + bob), head = step(length(vec2(px * 0.62, y - 1.05 - r * 0.2 - bob)), 0.15);
        if (mix(max(body, head), step(y, 0.9), far) < 0.5) discard;
        vec3 cloth = 0.25 + 0.75 * cos(6.28 * (r * 3.0 + vec3(0.0, 0.33, 0.67)));
        diffuseColor.rgb = mix(diffuseColor.rgb, cloth * vec3(0.24, 0.16, 0.34), mix(0.6, 0.3, far));`)
      .replace('#include <emissivemap_fragment>', `
        float phone = step(0.94, ch(vec2(id, row + 7.0))) * step(length(vec2(px * 0.62, y - 0.75)), 0.1) * (1.0 - far);
        totalEmissiveRadiance += vec3(1.6, 1.8, 2.2) * phone + vec3(0.03, 0.03, 0.06);`);
  };
  return new Mesh(flat(pos, uv), m);
}

function fenceMesh(pos: number[], uv: number[]): Mesh {
  const m = new MeshBasicMaterial({ color: new Color(0x4a5a9a).multiplyScalar(0.6), transparent: true, side: DoubleSide, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <color_fragment>', `
      vec2 q = vec2(vC.x + vC.y, vC.x - vC.y) * 2.2, w = fwidth(q) + 0.02;
      vec2 l = 1.0 - smoothstep(vec2(0.0), w * 1.2, abs(fract(q) - 0.5) );
      float wire = mix(max(l.x, l.y), 0.12, smoothstep(0.25, 0.7, max(w.x, w.y)));
      float pole = 1.0 - smoothstep(0.05, 0.09 + fwidth(vC.x), abs(fract(vC.x / 8.0) - 0.5) * 8.0);
      diffuseColor.a = max(wire * 0.55, pole);`);
  };
  return new Mesh(flat(pos, uv), m);
}
