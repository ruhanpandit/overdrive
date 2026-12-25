import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Object3D,
} from 'three';
import type { CarId } from '../data/cars';
import type { Damage } from '../sim/damage';
import { Dents } from './dents';
import { bake, FACTORY, type Livery, type Models } from './models';
import { surfaceMaterial, type SurfaceMaterial } from './surface';
import { glowMaterial } from './trackView';

export const RIVAL_LIVERIES: Livery[] = [
  { body: 0x14121c, panel: 0x26222f, cyan: 0x59ff3c, magenta: 0x59ff3c },
  { body: 0x5a1fd0, panel: 0x14121c, cyan: 0xf000f0, magenta: 0x19f0f0 },
  { body: 0xb01030, panel: 0x14121c, cyan: 0xffb43c, magenta: 0xffb43c },
  { body: 0x0d6e8c, panel: 0x14121c, cyan: 0x19f0f0, magenta: 0xffffff },
  { body: 0xd07a12, panel: 0x14121c, cyan: 0xffb43c, magenta: 0xf000f0 },
];

/** What the car looks like this frame. All of it is cosmetic. */
export interface CarPose { speed: number; steer: number; yawRate: number; accel: number; braking: boolean; boosting: boolean; dt: number }

export class CarView {
  readonly root = new Group();
  private readonly chassis = new Group();
  private readonly wheels: { mesh: Mesh; radius: number; front: boolean; base: number }[] = [];
  private readonly paint: SurfaceMaterial = surfaceMaterial();
  private readonly flame: Mesh;
  private readonly halo: Mesh;
  private readonly owned: { dispose(): void }[] = [this.paint];
  private readonly dents: Dents;
  private spin = 0;
  private roll = 0;
  private pitch = 0;
  private steer = 0;
  private flameSize = 0;
  /** Tail of the car, where flames and smoke start. */
  readonly tail: number;
  readonly rearTrack: number;
  readonly rearZ: number;

  constructor(models: Models, id: CarId, livery: Livery = FACTORY) {
    const model = models.cars[id];
    const body = new Mesh(bake(model.body, livery), this.paint);
    body.castShadow = true;
    this.owned.push(body.geometry);
    this.dents = new Dents(body.geometry);
    this.chassis.add(body);
    this.root.add(this.chassis);
    for (const w of model.wheels) {
      const mesh = new Mesh(bake(w.parts, livery), this.paint);
      mesh.position.copy(w.hub);
      mesh.rotation.order = 'YXZ';
      mesh.castShadow = true;
      this.owned.push(mesh.geometry);
      this.wheels.push({ mesh, radius: Math.max(0.2, w.radius), front: w.name.startsWith('wheel_F'), base: w.hub.y });
      this.root.add(mesh);
    }
    const box = body.geometry.boundingBox!;
    this.tail = box.min.z;
    const rear = model.wheels[2]!.hub;
    this.rearTrack = Math.abs(rear.x);
    this.rearZ = rear.z;

    // Underglow and headlight pool: two soft cards in one draw.
    const cards = this.cards(box.max.z, livery);
    const glow = glowMaterial(new Color(0xffffff), 1) as MeshBasicMaterial;
    glow.vertexColors = true;
    glow.polygonOffset = true;
    glow.polygonOffsetFactor = -4;
    this.halo = new Mesh(cards, glow);
    this.halo.renderOrder = 2;
    this.root.add(this.halo);

    const cone = new ConeGeometry(0.13, 1, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
    const flame = new MeshBasicMaterial({ color: new Color(livery.cyan).lerp(new Color(0xffffff), 0.25).multiplyScalar(5), transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false });
    this.flame = new Mesh(pair(cone, 0.32), flame);
    this.flame.position.set(0, 0.42, this.tail + 0.05);
    this.flame.visible = false;
    this.chassis.add(this.flame);
    this.owned.push(cards, glow, this.flame.geometry, flame, cone);
  }

  private cards(nose: number, l: Livery): BufferGeometry {
    const under = new PlaneGeometry(4.2, 7).rotateX(-Math.PI / 2).translate(0, 0.05, 0);
    const beam = new PlaneGeometry(6.5, 17).rotateX(-Math.PI / 2).translate(0, 0.05, nose + 6.5);
    const g = new BufferGeometry(), a = new Color(l.cyan).lerp(new Color(l.magenta), 0.5).multiplyScalar(0.55), b = new Color(0xcfe8ff).multiplyScalar(0.16);
    const cat = (k: string, n: number) => new BufferAttribute(new Float32Array([...under.getAttribute(k).array, ...beam.getAttribute(k).array]), n);
    g.setAttribute('position', cat('position', 3));
    g.setAttribute('uv', cat('uv', 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array([a, a, a, a, b, b, b, b].flatMap((c) => [c.r, c.g, c.b])), 3));
    g.setIndex([...under.index!.array, ...[...beam.index!.array].map((i) => i + 4)]);
    under.dispose();
    beam.dispose();
    return g;
  }

  update(p: CarPose): void {
    const k = 1 - Math.exp(-10 * p.dt);
    this.spin = (this.spin + (p.speed * p.dt) / this.wheels[0]!.radius) % (Math.PI * 2);
    this.steer += (-p.steer * 0.42 - this.steer) * k;
    // Leans out of the corner; dips under braking and squats under power.
    this.roll += (Math.max(-0.06, Math.min(0.06, p.yawRate * p.speed * 0.0021)) - this.roll) * k;
    this.pitch += (Math.max(-0.02, Math.min(0.03, -p.accel * 0.0011)) - this.pitch) * k;
    this.chassis.rotation.set(this.pitch, 0, this.roll);
    for (const w of this.wheels) w.mesh.rotation.set(this.spin, w.front ? this.steer : 0, 0);
    this.paint.uSignal.value += ((p.braking ? 4 : 1) - this.paint.uSignal.value) * Math.min(1, k * 2);
    this.flameSize += ((p.boosting ? 1 : 0) - this.flameSize) * Math.min(1, p.dt * 14);
    this.flame.visible = this.flameSize > 0.03;
    this.flame.scale.set(this.flameSize, this.flameSize, this.flameSize * (1.5 + 0.35 * Math.sin(this.spin * 9)));
  }

  setDamage(d: Damage): void {
    this.dents.update(d);
  }

  setHalo(on: boolean): void {
    this.halo.visible = on;
  }

  addTo(parent: Object3D): this {
    parent.add(this.root);
    return this;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.owned.forEach((o) => o.dispose());
  }
}

function pair(g: BufferGeometry, x: number): BufferGeometry {
  const src = g.toNonIndexed(), p = src.getAttribute('position').array, out = new Float32Array(p.length * 2);
  for (let i = 0; i < p.length; i += 3) {
    out.set([p[i]! - x, p[i + 1]!, p[i + 2]!], i);
    out.set([p[i]! + x, p[i + 1]!, p[i + 2]!], i + p.length);
  }
  src.dispose();
  const r = new BufferGeometry();
  r.setAttribute('position', new BufferAttribute(out, 3));
  return r;
}

/** Translucent replay car for Time Trial. */
export class GhostView {
  readonly root = new Group();
  private readonly mat = new MeshBasicMaterial({ color: new Color(0x19f0f0).multiplyScalar(0.8), transparent: true, opacity: 0.22, depthWrite: false });
  private readonly geo: BufferGeometry[] = [];
  constructor(models: Models, id: CarId) {
    const m = models.cars[id];
    const add = (g: BufferGeometry) => { this.geo.push(g); const mesh = new Mesh(g, this.mat); this.root.add(mesh); return mesh; };
    add(bake(m.body));
    for (const w of m.wheels) add(bake(w.parts)).position.copy(w.hub);
  }
  dispose(): void {
    this.root.removeFromParent();
    this.geo.forEach((g) => g.dispose());
    this.mat.dispose();
  }
}
