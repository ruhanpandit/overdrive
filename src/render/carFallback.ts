import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Vector3 } from 'three';
import type { CarId } from '../data/cars';
import type { CarModel, Part, Wheel, WheelName } from './models';

/** One cross-section of the body, nose at +Z. Widths are half-widths. */
type Station = [z: number, yLow: number, yMid: number, yTop: number, wLow: number, wMid: number, wTop: number];

interface Shape {
  body: Station[];
  cabin: Station[];
  wheelZ: [front: number, rear: number];
  track: number;
  radius: number;
  tyre: number;
  wing: [y: number, z: number, halfWidth: number] | null;
}

const SHAPES: Record<CarId, Shape> = {
  zenra: {
    body: [[2.3, 0.2, 0.34, 0.42, 0.62, 0.7, 0.55], [1.75, 0.16, 0.45, 0.62, 0.88, 0.96, 0.7], [0.7, 0.16, 0.5, 0.8, 0.84, 0.94, 0.78], [-0.8, 0.16, 0.55, 0.88, 0.88, 0.98, 0.8], [-1.9, 0.22, 0.6, 0.92, 0.9, 1.0, 0.82], [-2.3, 0.34, 0.62, 0.84, 0.76, 0.9, 0.78]],
    cabin: [[1.05, 0.7, 0.72, 0.74, 0.62, 0.62, 0.4], [0.1, 0.78, 0.98, 1.16, 0.74, 0.68, 0.46], [-0.6, 0.8, 1.0, 1.18, 0.74, 0.68, 0.46], [-1.8, 0.86, 0.9, 0.93, 0.6, 0.58, 0.4]],
    wheelZ: [1.38, -1.38], track: 0.86, radius: 0.36, tyre: 0.3, wing: [1.2, -2.05, 0.9],
  },
  quinque: {
    body: [[2.45, 0.18, 0.28, 0.34, 0.5, 0.62, 0.5], [1.8, 0.14, 0.4, 0.54, 0.84, 0.94, 0.62], [0.6, 0.14, 0.42, 0.7, 0.76, 0.86, 0.7], [-1.0, 0.14, 0.48, 0.8, 0.82, 0.94, 0.72], [-2.0, 0.2, 0.5, 0.78, 0.84, 0.98, 0.7], [-2.6, 0.36, 0.5, 0.62, 0.6, 0.74, 0.56]],
    cabin: [[0.9, 0.6, 0.62, 0.64, 0.5, 0.5, 0.3], [0.0, 0.68, 0.86, 1.04, 0.62, 0.56, 0.34], [-0.7, 0.72, 0.88, 1.06, 0.62, 0.54, 0.32], [-2.3, 0.74, 0.78, 0.82, 0.3, 0.26, 0.14]],
    wheelZ: [1.5, -1.5], track: 0.84, radius: 0.36, tyre: 0.32, wing: null,
  },
  retura: {
    body: [[2.1, 0.22, 0.44, 0.58, 0.74, 0.84, 0.7], [1.6, 0.18, 0.52, 0.72, 0.9, 0.98, 0.78], [0.6, 0.18, 0.56, 0.88, 0.88, 0.96, 0.82], [-1.0, 0.18, 0.6, 0.98, 0.9, 1.0, 0.84], [-1.85, 0.24, 0.66, 1.02, 0.9, 1.0, 0.86], [-2.15, 0.36, 0.7, 0.98, 0.8, 0.92, 0.82]],
    cabin: [[1.2, 0.76, 0.78, 0.8, 0.7, 0.7, 0.5], [0.35, 0.86, 1.08, 1.28, 0.8, 0.74, 0.54], [-0.9, 0.94, 1.14, 1.32, 0.82, 0.76, 0.56], [-1.95, 0.98, 1.02, 1.06, 0.76, 0.72, 0.56]],
    wheelZ: [1.32, -1.3], track: 0.87, radius: 0.37, tyre: 0.28, wing: [1.36, -1.85, 0.72],
  },
  goliath: {
    body: [[2.4, 0.34, 0.62, 0.86, 0.9, 0.98, 0.84], [2.0, 0.28, 0.7, 1.0, 0.98, 1.04, 0.92], [0.7, 0.28, 0.74, 1.08, 0.98, 1.04, 0.94], [-0.6, 0.28, 0.76, 1.08, 0.98, 1.04, 0.96], [-2.1, 0.3, 0.76, 1.06, 0.98, 1.04, 0.96], [-2.4, 0.42, 0.76, 1.02, 0.92, 1.0, 0.94]],
    cabin: [[1.25, 0.98, 1.0, 1.04, 0.84, 0.84, 0.7], [0.55, 1.06, 1.34, 1.58, 0.92, 0.86, 0.7], [-0.45, 1.06, 1.34, 1.6, 0.92, 0.86, 0.7], [-0.75, 1.06, 1.1, 1.14, 0.9, 0.88, 0.72]],
    wheelZ: [1.45, -1.45], track: 0.93, radius: 0.44, tyre: 0.36, wing: null,
  },
};

function triangles(verts: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(verts), 3));
  g.computeVertexNormals();
  return g;
}

/** Skins an eight-sided hull through the stations. */
function loft(st: Station[]): BufferGeometry {
  const ring = ([z, y0, y1, y2, w0, w1, w2]: Station) =>
    [[w0, y0], [w1, y1], [w2, y2], [-w2, y2], [-w1, y1], [-w0, y0]].map(([x, y]) => [x!, y!, z]);
  const v: number[] = [];
  const rings = st.map(ring);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 6; k++) {
    const a = rings[i]![k]!, b = rings[i]![(k + 1) % 6]!, c = rings[i + 1]![(k + 1) % 6]!, d = rings[i + 1]![k]!;
    v.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const cap = (r: number[][], flip: boolean) => {
    for (let k = 1; k < 5; k++) v.push(...r[0]!, ...(flip ? r[k + 1]! : r[k]!), ...(flip ? r[k]! : r[k + 1]!));
  };
  cap(rings[0]!, false);
  cap(rings.at(-1)!, true);
  return triangles(v);
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const g = new BoxGeometry(w, h, d);
  g.rotateX(rx);
  g.rotateY(ry);
  return g.translate(x, y, z);
};

/** A thin glowing bar between two points. */
function bar(a: [number, number, number], b: [number, number, number], t = 0.035): BufferGeometry {
  const p = new Vector3(...a), q = new Vector3(...b), d = q.clone().sub(p), g = new BoxGeometry(t, t, d.length());
  g.rotateX(-Math.asin(d.y / d.length()));
  g.rotateY(Math.atan2(d.x, d.z));
  const m = p.add(q).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}

export function proceduralWheel(name: WheelName, hub: Vector3, radius: number, width: number): Wheel {
  const side = hub.x > 0 ? 1 : -1, parts: Part[] = [];
  const turn = (g: BufferGeometry) => g.rotateZ(Math.PI / 2);
  parts.push({ material: 'tyre', geometry: turn(new CylinderGeometry(radius, radius, width, 18)) });
  parts.push({ material: 'panel', geometry: turn(new CylinderGeometry(radius * 0.74, radius * 0.74, 0.02, 18)).translate(side * (width / 2 + 0.005), 0, 0) });
  for (let i = 0; i < 9; i++) {
    const g = box(0.03, radius * 0.66, 0.05, side * (width / 2 + 0.02), radius * 0.36, 0, 0, 0.35);
    parts.push({ material: 'rim', geometry: g.rotateX((i / 9) * Math.PI * 2) });
  }
  // Lit segments on part of the rim, as on the original wheels, so rotation is visible.
  for (let i = 0; i < 5; i++) {
    const g = box(0.02, radius * 0.15, radius * 0.2, side * (width / 2 + 0.012), radius * 0.86, 0);
    parts.push({ material: i % 2 ? 'neonCyan' : 'neonMagenta', geometry: g.rotateX(i * 0.38 - 0.76) });
  }
  return { name, hub, radius, parts };
}

const cache = new Map<CarId, CarModel>();

export function fallbackCar(id: CarId): CarModel {
  const cached = cache.get(id);
  if (cached) return cached;
  const s = SHAPES[id], body: Part[] = [], add = (material: string, geometry: BufferGeometry) => { body.push({ material, geometry }); };
  add('body', loft(s.body));
  add('glass', loft(s.cabin));
  const nose = s.body[0]!, next = s.body[1]!, tail = s.body.at(-1)!, hip = s.body.at(-2)!;
  for (const side of [-1, 1]) {
    // Shoulder light line, cabin line, headlights and tail lights.
    for (let i = 0; i + 1 < s.body.length; i++) {
      const a = s.body[i]!, b = s.body[i + 1]!;
      add(i < 1 ? 'headlight' : 'neonCyan', bar([side * (a[5] + 0.012), a[2] + 0.02, a[0]], [side * (b[5] + 0.012), b[2] + 0.02, b[0]], i < 1 ? 0.05 : 0.028));
    }
    for (let i = 0; i + 1 < s.cabin.length; i++) {
      const a = s.cabin[i]!, b = s.cabin[i + 1]!;
      add('neonMagenta', bar([side * a[6], a[3] + 0.01, a[0]], [side * b[6], b[3] + 0.01, b[0]], 0.026));
    }
    add('panel', box(0.1, 0.12, s.wheelZ[0] - s.wheelZ[1] - s.radius * 2.5, side * (next[4] + 0.02), s.body[2]![1] + 0.06, 0));
    add('trim', box(0.16, 0.07, 0.12, side * (s.cabin[1]![4] + 0.14), s.cabin[1]![1] + 0.12, s.cabin[1]![0] + 0.35));
    if (s.wing) add('trim', box(0.06, s.wing[0] - hip[3] + 0.05, 0.24, side * s.wing[2] * 0.6, (s.wing[0] + hip[3]) / 2, s.wing[1]));
  }
  add('panel', box(nose[4] * 1.7, 0.1, 0.1, 0, nose[1] + 0.05, nose[0] - 0.02));
  add('taillight', box(tail[5] * 1.8, 0.07, 0.05, 0, tail[2] + 0.08, tail[0] - 0.02));
  add('panel', box(tail[4] * 1.6, 0.16, 0.08, 0, tail[1] + 0.06, tail[0] + 0.02));
  if (s.wing) {
    add('panel', box(s.wing[2] * 2, 0.05, 0.34, 0, s.wing[0], s.wing[1]));
    add('neonCyan', box(s.wing[2] * 2, 0.02, 0.03, 0, s.wing[0], s.wing[1] - 0.18));
  }
  if (id === 'goliath') {
    add('panel', box(1.6, 0.03, 1.4, 0, 1.07, -1.5));
    add('trim', box(1.7, 0.42, 0.1, 0, 0.64, 2.38));
    for (const y of [0.52, 0.64, 0.76]) add('neonCyan', box(1.5, 0.025, 0.03, 0, y, 2.44));
  }
  if (id === 'quinque') add('body', loft([[-1.2, 0.8, 0.82, 0.84, 0.03, 0.03, 0.02], [-2.2, 0.72, 0.98, 1.22, 0.04, 0.03, 0.02], [-2.62, 0.62, 0.95, 1.24, 0.03, 0.03, 0.02]]));
  if (id === 'retura') add('headlight', box(nose[5] * 1.7, 0.035, 0.03, 0, nose[2] + 0.05, nose[0] + 0.01));
  const wheels = (['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'] as WheelName[]).map((name, i) =>
    proceduralWheel(name, new Vector3((i % 2 ? -1 : 1) * s.track, s.radius, s.wheelZ[i < 2 ? 0 : 1]), s.radius, s.tyre));
  const model = { body, wheels, original: false };
  cache.set(id, model);
  return model;
}
