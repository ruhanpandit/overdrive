import { Color, Group, IcosahedronGeometry, Mesh, Vector3, type BufferGeometry, type Scene } from 'three';
import { Builder, type SurfaceMaterial } from '../surface';
import type { Particles } from './particles';

const FIRE = [0xffd27a, 0xffa030, 0xff6a1c, 0xe0301a], SPARK = new Color(0xffb43c).multiplyScalar(5), SOOT = new Color(0x1c1822);
interface Bit { mesh: Mesh; vx: number; vy: number; vz: number; size: number; late: number; fire: boolean }

/** A low-poly explosion: faceted fireballs that swell and shrink, and pieces that bounce. */
export class Blast {
  private readonly root = new Group();
  private readonly shapes: BufferGeometry[] = [];
  private readonly bits: Bit[] = [];
  private t = -1;

  constructor(private readonly scene: Scene, surface: SurfaceMaterial) {
    for (const [i, color] of FIRE.entries()) {
      const g = new IcosahedronGeometry(1, 1);
      this.shapes.push(new Builder().geometry(g, { color, glow: [2.1, 1.7, 1.4, 1][i]! }).build());
      g.dispose();
    }
    this.shapes.push(new Builder().box(1, 0.35, 0.7, { color: 0x1b1824, rough: 0.6 }).build());
    for (let i = 0; i < 44; i++) {
      const fire = i < 18, mesh = new Mesh(this.shapes[fire ? i % 4 : 4], surface);
      this.root.add(mesh);
      this.bits.push({ mesh, vx: 0, vy: 0, vz: 0, size: 1, late: 0, fire });
    }
    this.root.visible = false;
    scene.add(this.root);
  }

  /** `push` is the speed the wreck keeps. */
  fire(at: Vector3, push: Vector3, sparks: Particles, smoke: Particles, scale = 1): void {
    const r = () => Math.random() - 0.5;
    this.t = 0;
    this.root.visible = true;
    this.root.position.copy(at);
    for (const b of this.bits) {
      const out = b.fire ? 5 : 19;
      b.vx = r() * out + push.x * 0.5;
      b.vz = r() * out + push.z * 0.5;
      b.vy = b.fire ? 1 + Math.random() * 5 : 5 + Math.random() * 12;
      b.size = scale * (b.fire ? 0.9 + Math.random() * 1.5 : 0.18 + Math.random() * 0.5);
      b.late = b.fire ? Math.random() * 0.22 : 0;
      b.mesh.position.set(r() * 1.6, 0.6 + Math.random(), r() * 2.6);
      b.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    }
    for (let k = 0; k < 90; k++) sparks.emit(at.x, at.y + 0.8, at.z, r() * 34 + push.x * 0.4, 3 + Math.random() * 17, r() * 34 + push.z * 0.4, 0.15 + Math.random() * 0.2, 0.6 + Math.random() * 0.9, 1, SPARK);
    for (let k = 0; k < 44; k++) smoke.emit(at.x + r() * 3, at.y + 1 + Math.random() * 2, at.z + r() * 3, r() * 6 + push.x * 0.3, 1.5 + Math.random() * 4, r() * 6 + push.z * 0.3, 2 + Math.random() * 1.8, 1.4 + Math.random() * 1.6, 0.6, SOOT);
  }

  update(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    for (const b of this.bits) {
      const p = b.mesh.position, t = this.t - b.late;
      if (b.fire) {
        // Quick to swell, slower to go.
        const s = t <= 0 ? 0 : t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.18) / 1.1);
        b.mesh.scale.setScalar(Math.max(0.001, b.size * s));
        b.vx *= Math.exp(-2.4 * dt);
        b.vz *= Math.exp(-2.4 * dt);
      } else {
        b.mesh.scale.setScalar(b.size);
        b.vy -= 16 * dt;
        b.mesh.rotation.x += dt * 7;
        b.mesh.rotation.y += dt * 4;
      }
      p.x += b.vx * dt;
      p.y += b.vy * dt;
      p.z += b.vz * dt;
      if (!b.fire && p.y < 0.12) { p.y = 0.12; b.vy = Math.abs(b.vy) * 0.35; b.vx *= 0.7; b.vz *= 0.7; }
    }
  }

  clear(): void {
    this.t = -1;
    this.root.visible = false;
  }

  dispose(): void {
    this.scene.remove(this.root);
    this.shapes.forEach((g) => g.dispose());
  }
}
