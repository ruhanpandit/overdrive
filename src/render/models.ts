import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CARS, type CarId } from '../data/cars';
import { fallbackCar } from './carFallback';
import { PALETTE } from './palette';
import type { Finish } from './surface';

/** The shared material set. Converted models use these names and nothing else. */
export type MaterialName =
  'body' | 'panel' | 'glass' | 'trim' | 'tyre' | 'rim' | 'neonCyan' | 'neonMagenta' | 'headlight' | 'taillight'
  | 'wall' | 'windowPink' | 'windowBlue' | 'amber' | 'white' | 'orange';

export interface Livery { body: number; panel: number; cyan: number; magenta: number }

export const FACTORY: Livery = { body: 0xe9e6f2, panel: 0x15131d, cyan: PALETTE.cyan, magenta: PALETTE.magenta };

export function finishFor(name: string, l: Livery = FACTORY): Finish {
  switch (name as MaterialName) {
    case 'body': return { color: l.body, rough: 0.28, metal: 0.25 };
    case 'panel': return { color: l.panel, rough: 0.35, metal: 0.4 };
    case 'glass': return { color: 0x0a0912, rough: 0.08, metal: 0.6 };
    case 'tyre': return { color: 0x0c0b10, rough: 0.85 };
    case 'rim': return { color: 0x3a3848, rough: 0.35, metal: 0.8 };
    case 'neonCyan': return { color: l.cyan, glow: 2.6 };
    case 'neonMagenta': return { color: l.magenta, glow: 2.6 };
    case 'headlight': return { color: 0xe8fbff, glow: 3 };
    case 'taillight': return { color: PALETTE.red, glow: 1.5, signal: true };
    case 'windowPink': return { color: PALETTE.windowPink, rough: 0.9, glow: 0.62 };
    case 'windowBlue': return { color: PALETTE.windowBlue, rough: 0.9, glow: 0.62 };
    case 'amber': return { color: PALETTE.amber, glow: 1.8 };
    case 'white': return { color: 0xffffff, glow: 1.1 };
    case 'orange': return { color: 0xd2500c, rough: 0.6 };
    case 'wall': return { color: 0x1b1626, rough: 0.5, metal: 0.4 };
    default: return { color: 0x14121b, rough: 0.5, metal: 0.4 };
  }
}

export interface Part { material: string; geometry: BufferGeometry }
export type WheelName = 'wheel_FL' | 'wheel_FR' | 'wheel_RL' | 'wheel_RR';
export interface Wheel { name: WheelName; hub: Vector3; radius: number; parts: Part[] }
export interface CarModel { body: Part[]; wheels: Wheel[]; original: boolean }
export interface PropModel { geometry: BufferGeometry; radius: number; height: number }
export interface Models {
  cars: Record<CarId, CarModel>;
  buildings: PropModel[];
  props: Record<string, PropModel>;
  /** Names that fell back to procedural shapes. */
  missing: string[];
}

/** Bakes parts into one geometry with colour and finish in vertex attributes. */
export function bake(parts: Part[], livery?: Livery): BufferGeometry {
  let count = 0;
  for (const p of parts) count += p.geometry.index?.count ?? p.geometry.getAttribute('position').count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), surf = new Float32Array(count * 4);
  const c = new Color();
  let v = 0;
  for (const { material, geometry } of parts) {
    const f = finishFor(material, livery), p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), idx = geometry.index;
    c.set(f.color);
    const m = idx?.count ?? p.count;
    for (let i = 0; i < m; i++, v++) {
      const k = idx ? idx.getX(i) : i;
      pos.set([p.getX(k), p.getY(k), p.getZ(k)], v * 3);
      nor.set([n.getX(k), n.getY(k), n.getZ(k)], v * 3);
      col.set([c.r, c.g, c.b], v * 3);
      surf.set([f.rough ?? 0.6, f.metal ?? 0, f.glow ?? 0, f.signal ? 1 : 0], v * 4);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setAttribute('aSurf', new BufferAttribute(surf, 4));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** Meshes under a node, in world axes around the node's origin. Quantised attributes are expanded to floats. */
function partsUnder(root: Group | Mesh, skip: (name: string) => boolean): Part[] {
  root.updateWorldMatrix(true, true);
  // Compression stores its scale on the node, so only the position is taken off.
  const o = root.getWorldPosition(new Vector3()), inverse = new Matrix4().makeTranslation(-o.x, -o.y, -o.z), parts: Part[] = [];
  const visit = (o: Group | Mesh) => {
    if (o !== root && skip(o.name)) return;
    if ((o as Mesh).isMesh) {
      const src = (o as Mesh).geometry, g = new BufferGeometry();
      for (const key of ['position', 'normal']) {
        const a = src.getAttribute(key), out = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) out.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
        g.setAttribute(key, new BufferAttribute(out, 3));
      }
      g.setIndex(src.index);
      g.applyMatrix4(new Matrix4().multiplyMatrices(inverse, o.matrixWorld));
      const m = (o as Mesh).material;
      parts.push({ material: (Array.isArray(m) ? m[0] : m)?.name ?? '', geometry: g });
    }
    o.children.forEach((k) => visit(k as Group));
  };
  visit(root);
  return parts;
}

const WHEELS: WheelName[] = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'];

function readCar(scene: Group, id: CarId): CarModel {
  const body = partsUnder(scene, (n) => n.startsWith('wheel_'));
  if (!body.length) throw new Error('no body');
  const spare = fallbackCar(id);
  const wheels = WHEELS.map((name, i): Wheel => {
    const node = scene.getObjectByName(name) as Group | undefined;
    if (!node) return spare.wheels[i]!;
    const parts = partsUnder(node, () => false);
    if (!parts.length) return { ...spare.wheels[i]!, hub: node.getWorldPosition(new Vector3()) };
    // Quantising can shift a node's origin, so take the hub from the wheel's own bounds.
    const box = bake(parts).boundingBox!, c = box.getCenter(new Vector3());
    parts.forEach((p) => p.geometry.translate(-c.x, -c.y, -c.z));
    return { name, hub: node.getWorldPosition(new Vector3()).add(c), radius: (box.max.y - box.min.y) / 2, parts };
  });
  return { body, wheels, original: true };
}

interface Manifest { cars: Partial<Record<CarId, string>>; buildings: string[]; props: Record<string, string>; bytes: Record<string, number> }

/** Loads whatever converted models exist. Anything missing or broken becomes a procedural shape. */
export async function loadModels(onProgress: (fraction: number) => void): Promise<Models> {
  const base = `${import.meta.env.BASE_URL}assets/`;
  const cars = Object.fromEntries(CARS.map((c) => [c.id, fallbackCar(c.id)])) as Record<CarId, CarModel>;
  const models: Models = { cars, buildings: [], props: {}, missing: [] };
  let manifest: Manifest;
  try {
    const r = await fetch(`${base}manifest.json`);
    if (!r.ok) throw new Error(String(r.status));
    manifest = (await r.json()) as Manifest;
  } catch {
    models.missing = ['manifest'];
    onProgress(1);
    return models;
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const total = Object.values(manifest.bytes ?? {}).reduce((a, b) => a + b, 0) || 1;
  let done = 0;
  const load = async (file: string, use: (g: Group) => void) => {
    try {
      const r = await fetch(base + file);
      if (!r.ok) throw new Error(String(r.status));
      const gltf = await loader.parseAsync(await r.arrayBuffer(), '');
      use(gltf.scene);
    } catch {
      models.missing.push(file);
    }
    done += manifest.bytes?.[file] ?? 0;
    onProgress(Math.min(1, done / total));
  };
  const prop = (g: Group): PropModel => {
    const geometry = bake(partsUnder(g, () => false)), b = geometry.boundingBox!;
    return { geometry, radius: Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)), height: b.max.y };
  };
  const buildings: PropModel[] = [];
  await Promise.all([
    ...Object.entries(manifest.cars ?? {}).map(([id, f]) => load(f, (g) => { cars[id as CarId] = readCar(g, id as CarId); })),
    ...(manifest.buildings ?? []).map((f, i) => load(f, (g) => { buildings[i] = prop(g); })),
    ...Object.entries(manifest.props ?? {}).map(([id, f]) => load(f, (g) => { models.props[id] = prop(g); })),
  ]);
  models.buildings = buildings.filter(Boolean);
  onProgress(1);
  return models;
}
