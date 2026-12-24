import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, LineBasicMaterial, LineSegments, type PerspectiveCamera, Vector3 } from 'three';
import { PALETTE } from '../palette';

/** Lines of light rushing past the camera above 60 m/s. */
export class Streaks {
  readonly lines: LineSegments;
  private readonly seeds: { x: number; y: number; z: number; tint: Color }[] = [];
  private readonly pos: BufferAttribute;
  private readonly mat = new LineBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false });
  private readonly v = new Vector3();
  strength = 0;

  constructor(count = 70) {
    const col = new Float32Array(count * 6), colors = [PALETTE.windowBlue, PALETTE.cyan, PALETTE.windowPink, PALETTE.amber];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, r = 3.2 + Math.random() * 6;
      const tint = new Color(colors[i % 4]!);
      this.seeds.push({ x: Math.cos(a) * r * 1.5, y: Math.abs(Math.sin(a) * r) * 0.9 - 0.4, z: -Math.random() * 70, tint });
      col.set([tint.r, tint.g, tint.b, 0, 0, 0], i * 6);
    }
    const g = new BufferGeometry();
    this.pos = new BufferAttribute(new Float32Array(count * 6), 3);
    this.pos.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('color', new BufferAttribute(col, 3));
    this.lines = new LineSegments(g, this.mat);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 6;
  }

  update(camera: PerspectiveCamera, speed: number, boosting: boolean, enabled: boolean, dt: number): void {
    const want = enabled ? Math.min(1, Math.max(0, (speed - 60) / 22)) * (boosting ? 1 : 0.55) : 0;
    this.strength += (want - this.strength) * (1 - Math.exp(-6 * dt));
    this.lines.visible = this.strength > 0.02;
    if (!this.lines.visible) return;
    this.mat.opacity = this.strength * 0.8;
    const len = speed * 0.05;
    this.seeds.forEach((s, i) => {
      s.z += speed * dt;
      if (s.z > 2) s.z -= 72;
      this.v.set(s.x, s.y, s.z).applyMatrix4(camera.matrixWorld);
      this.pos.setXYZ(i * 2, this.v.x, this.v.y, this.v.z);
      this.v.set(s.x, s.y, s.z - len).applyMatrix4(camera.matrixWorld);
      this.pos.setXYZ(i * 2 + 1, this.v.x, this.v.y, this.v.z);
    });
    this.pos.needsUpdate = true;
  }

  dispose(): void {
    this.lines.geometry.dispose();
    this.mat.dispose();
  }
}
