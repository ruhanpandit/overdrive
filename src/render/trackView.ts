import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Vector3, type Material, type Texture,
} from 'three';
import { emptySample, sampleAt, type Track } from '../sim/track';
import type { ThemeId } from '../data/tracks';
import { PALETTE, type Theme } from './palette';
import { at, Builder, type Finish, type SurfaceMaterial } from './surface';

/** Continuous barrier profile. The wall face sits exactly on the collision limit. */
const RAIL_HEIGHT = 0.85;

function roadGeometry(track: Track): BufferGeometry {
  const { n, samples, ds } = track, columns = 5;
  const pos = new Float32Array((n + 1) * columns * 3), info = new Float32Array((n + 1) * columns * 3);
  const nor = new Float32Array((n + 1) * columns * 3);
  let v = 0;
  for (let r = 0; r <= n; r++) {
    const s = samples[r % n]!, hw = s.w / 2 + 0.3;
    for (let c = 0; c < columns; c++, v++) {
      const d = (c / (columns - 1)) * 2 * hw - hw;
      pos.set([s.x - s.tz * d, s.y, s.z + s.tx * d], v * 3);
      const l = Math.hypot(1, s.grade);
      nor.set([(-s.tx * s.grade) / l, 1 / l, (-s.tz * s.grade) / l], v * 3);
      info.set([d, s.w / 2, r * ds], v * 3);
    }
  }
  const idx = new Uint32Array(n * (columns - 1) * 6);
  let q = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < columns - 1; c++) {
    const a = r * columns + c, b = a + 1, e = a + columns, f = e + 1;
    idx.set([a, b, e, b, f, e], q);
    q += 6;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('aRoad', new BufferAttribute(info, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}

function roadMaterial(t: Theme, length: number): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: t.road, roughness: 0.5, metalness: 0, envMapIntensity: 0.35 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uStrip = { value: t.strip };
    s.uniforms.uRailL = { value: t.railL };
    s.uniforms.uRailR = { value: t.railR };
    s.uniforms.uLength = { value: length };
    s.uniforms.uWet = { value: t.wet };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRoad; varying vec3 vRoad; varying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = aRoad; vWorld = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRoad; varying vec3 vWorld;
        uniform vec3 uStrip, uRailL, uRailR; uniform float uLength, uWet;
        float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
        float bar(float x, float a, float b) { float w = max(fwidth(x), 0.001); return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }`)
      .replace('#include <color_fragment>', `
        float lat = vRoad.x, edge = vRoad.y - abs(lat), along = vRoad.z;
        float grain = vnoise(vWorld.xz * 1.7) * 0.5 + vnoise(vWorld.xz * 9.0) * 0.5;
        float groove = exp(-pow((abs(lat) - 2.4) * 0.8, 2.0));
        diffuseColor.rgb *= (0.7 + 0.6 * grain) * (1.0 - 0.3 * groove);
        float toLine = min(along, uLength - along);
        vec2 sq = floor(vec2(lat, along) / 1.0);
        float checker = mod(sq.x + sq.y, 2.0) * (1.0 - step(2.0, along));
        float startZone = 1.0 - step(2.0, along);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01), startZone);`)
      .replace('#include <roughnessmap_fragment>', `
        float puddle = smoothstep(0.45, 0.75, vnoise(vWorld.xz * 0.11));
        float roughnessFactor = mix(0.72, mix(0.5, 0.2, puddle), uWet) + grain * 0.12;`)
      .replace('#include <emissivemap_fragment>', `
        float strip = bar(edge, 0.75, 1.3);
        float da = abs(fract(along / 12.0) - 0.5) * 12.0, dw = fwidth(along);
        float dash = (1.0 - smoothstep(0.16 - fwidth(lat), 0.16 + fwidth(lat), abs(lat))) * (1.0 - smoothstep(2.2 - dw, 2.2 + dw, da)) * (1.0 - startZone);
        totalEmissiveRadiance += uStrip * strip * 1.15;
        totalEmissiveRadiance += vec3(0.95, 0.92, 1.0) * dash;
        totalEmissiveRadiance += vec3(0.5) * checker;
        float fall = abs(edge - 1.0);
        totalEmissiveRadiance += uStrip * (exp(-fall * 1.6) * 0.12 + exp(-fall * 0.55) * 0.03);
        vec3 rail = lat < 0.0 ? uRailL : uRailR;
        totalEmissiveRadiance += rail * exp(-max(edge, 0.0) * 1.1) * 0.08;
        // Stretched glow: light smeared toward the viewer on damp patches.
        vec3 toEye = normalize(cameraPosition - vWorld);
        float grazing = pow(1.0 - clamp(toEye.y, 0.0, 1.0), 6.0);
        vec2 side = normalize(vec2(-toEye.z, toEye.x) + 1e-5);
        float smear = vnoise(vec2(dot(vWorld.xz, side) * 0.55, dot(vWorld.xz, toEye.xz) * 0.02));
        vec3 tint = mix(uRailR, vec3(0.55, 0.85, 1.0), smoothstep(0.35, 0.65, vnoise(vec2(dot(vWorld.xz, side) * 0.21, 3.0))));
        totalEmissiveRadiance += tint * grazing * smoothstep(0.52, 0.9, smear) * (0.3 + 0.7 * puddle) * 0.26 * uWet;`);
  };
  m.customProgramCacheKey = () => 'road';
  return m;
}

/** Sweeps a cross-section of (offset from wall, height) points along one side of the track. */
function sweep(b: Builder, track: Track, from: number, to: number, side: number, profile: [number, number, Finish][]): void {
  const point = (i: number, o: number, h: number) => {
    const s = track.samples[i % track.n]!, d = side * (s.w / 2 + o);
    return new Vector3(s.x - s.tz * d, s.y + h, s.z + s.tx * d);
  };
  for (let i = from; i < to; i++) {
    for (let p = 0; p < profile.length - 1; p++) {
      const [o0, h0, f] = profile[p]!, [o1, h1] = profile[p + 1]!;
      const a = point(i, o0, h0), c = point(i + 1, o0, h0), d = point(i + 1, o1, h1), e = point(i, o1, h1);
      if (side < 0) b.quad(a, c, d, e, f);
      else b.quad(a, e, d, c, f);
    }
  }
}

export interface TrackViewOptions { track: Track; theme: ThemeId; colors: Theme; surface: SurfaceMaterial; emblem: Texture | null }

export function createTrackView({ track, theme, colors, surface, emblem }: TrackViewOptions): Group {
  const group = new Group();
  const road = new Mesh(roadGeometry(track), roadMaterial(colors, track.length));
  road.receiveShadow = true;
  group.add(road);

  // Barriers in chunks, so parts behind the camera are culled.
  const wall: Finish = { color: colors.wall, rough: 0.55, metal: 0.3 };
  const chunk = 90;
  for (let from = 0; from < track.n; from += chunk) {
    const to = Math.min(track.n, from + chunk), b = new Builder();
    for (const side of [-1, 1]) {
      const glow: Finish = { color: side > 0 ? colors.railR : colors.railL, glow: 2.4 };
      sweep(b, track, from, to, side, [
        [0, 0, wall], [0.06, RAIL_HEIGHT - 0.16, glow], [0.06, RAIL_HEIGHT, wall], [0.4, RAIL_HEIGHT, wall], [0.7, -2.5, wall],
      ]);
    }
    if (colors.floor === 'clouds' || colors.floor === 'void') deck(b, track, from, to, wall, colors);
    chevrons(b, track, from, to);
    const m = new Mesh(b.build(), surface);
    m.receiveShadow = true;
    group.add(m);
  }
  group.add(gantry(track, theme, surface, emblem));
  return group;
}

/** The underside of a road that hangs in the air, with a light along each lower edge. */
function deck(b: Builder, track: Track, from: number, to: number, f: Finish, colors: Theme): void {
  for (let i = from; i < to; i += 3) {
    const point = (j: number, side: number, o: number, y: number) => {
      const s = track.samples[j % track.n]!, d = side * (s.w / 2 + o);
      return new Vector3(s.x - s.tz * d, s.y + y, s.z + s.tx * d);
    };
    const j = Math.min(to, i + 3);
    b.quad(point(i, -1, 0.7, -2.5), point(j, -1, 0.7, -2.5), point(j, 1, 0.7, -2.5), point(i, 1, 0.7, -2.5), f);
    for (const side of [-1, 1]) {
      const g: Finish = { color: side > 0 ? colors.railR : colors.railL, glow: 1.8 };
      const a = point(i, side, 0.8, -1.7), c = point(j, side, 0.8, -1.7), d = point(j, side, 0.8, -1.35), e = point(i, side, 0.8, -1.35);
      if (side > 0) b.quad(a, c, d, e, g); else b.quad(a, e, d, c, g);
    }
  }
}

/** Arrow boards on the outside of corners tighter than 75 m. */
function chevrons(b: Builder, track: Track, from: number, to: number): void {
  const panel: Finish = { color: 0x0b0911, rough: 0.5 };
  for (let i = Math.ceil(from / 9) * 9; i < to; i += 9) {
    const s = track.samples[i]!;
    if (Math.abs(s.k) < 1 / 75) continue;
    const outside = Math.sign(s.k), d = outside * (s.w / 2 + 0.9);
    const x = s.x - s.tz * d, z = s.z + s.tx * d;
    // Local +Z faces oncoming drivers, turned slightly toward the road.
    const face = Math.atan2(-s.tx, -s.tz) - outside * 0.45;
    const base = at(x, s.y, z, face);
    b.box(2.6, 1.7, 0.12, panel, base.clone().multiply(at(0, 1.95, 0)));
    b.box(0.14, 1.4, 0.14, panel, base.clone().multiply(at(-0.9, 0.6, -0.1)));
    b.box(0.14, 1.4, 0.14, panel, base.clone().multiply(at(0.9, 0.6, -0.1)));
    // Viewed from the front, local +X is the driver's left... the board faces them, so it is their right side mirrored.
    const point = outside > 0 ? -1 : 1;
    const arrow: Finish = { color: PALETTE.amber, glow: 2 };
    for (const o of [-0.65, 0.15]) {
      for (const up of [-1, 1]) {
        b.box(0.75, 0.2, 0.06, arrow, base.clone().multiply(at(o * point + 0.25 * point, 1.95 + up * 0.26, 0.1, 0, 0, -up * point * 0.75)));
      }
    }
  }
}

/** Start gantry. Everything hangs well above the chase camera. */
function gantry(track: Track, theme: ThemeId, surface: SurfaceMaterial, emblem: Texture | null): Group {
  const g = new Group(), s = sampleAt(track, 0, emptySample()), half = s.w / 2 + 2.2;
  const steel: Finish = { color: 0x14121d, rough: 0.4, metal: 0.6 };
  const cyan: Finish = { color: PALETTE.cyan, glow: 3 }, pink: Finish = { color: PALETTE.magenta, glow: 3 };
  const b = new Builder();
  for (const side of [-1, 1]) {
    b.box(1.1, 10, 1.4, steel, at(side * half, 5, 0));
    b.box(0.16, 9, 0.16, side > 0 ? cyan : pink, at(side * (half - 0.62), 5, -0.72));
    b.box(0.16, 9, 0.16, side > 0 ? cyan : pink, at(side * (half - 0.62), 5, 0.72));
  }
  b.box(half * 2 + 1.1, 2.4, 1.2, steel, at(0, 9.2, 0));
  b.box(half * 2, 0.14, 0.14, cyan, at(0, 10.45, -0.6));
  b.box(half * 2, 0.14, 0.14, pink, at(0, 7.95, -0.6));
  // Chequered band on both faces.
  for (let i = 0; i < 24; i++) for (let r = 0; r < 2; r++) {
    if ((i + r) % 2) continue;
    const w = (half * 2 - 1) / 24;
    b.box(w, 0.42, 0.05, { color: 0xffffff, glow: 0.9 }, at(-half + 0.5 + w * (i + 0.5), 8.35 + r * 0.42, -0.63));
  }
  const m = new Mesh(b.build(), surface);
  m.castShadow = theme !== 'city';
  g.add(m);
  if (emblem) {
    const mat = new MeshBasicMaterial({ map: emblem, transparent: true, side: DoubleSide, fog: false });
    mat.color.setScalar(1.5);
    const sign = new Mesh(new PlaneGeometry(3.4, 10.6), mat);
    sign.position.set(0, 16.4, 0);
    sign.rotation.y = Math.PI;
    g.add(sign);
  }
  g.position.set(s.x, s.y, s.z);
  g.rotation.y = Math.atan2(s.tx, s.tz);
  return g;
}

/** Soft additive glow card, used to fake light spill without real lights. */
export function glowMaterial(color: Color, strength: number): Material {
  const m = new MeshBasicMaterial({ color: new Color().copy(color).multiplyScalar(strength), transparent: true, blending: AdditiveBlending, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGlowUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlowUv = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGlowUv;')
      .replace('#include <opaque_fragment>', `float gd = length(vGlowUv - 0.5) * 2.0; float ga = max(0.0, 1.0 - gd);
        diffuseColor.a *= ga * ga; outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'glow';
  return m;
}
