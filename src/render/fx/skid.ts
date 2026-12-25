import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshBasicMaterial } from 'three';

const WIDTH = 0.13;

/** Tyre marks in one ring buffer of quads shared by every car. The oldest marks are overwritten. */
export class SkidMarks {
  readonly mesh: Mesh;
  private readonly pos: BufferAttribute;
  private readonly tint: BufferAttribute;
  private head = 0;
  private readonly last = new Map<number, { x: number; y: number; z: number; nx: number; nz: number }>();
  laid = 0;

  constructor(private readonly quads = 1600) {
    const g = new BufferGeometry();
    this.pos = new BufferAttribute(new Float32Array(quads * 12), 3);
    this.tint = new BufferAttribute(new Float32Array(quads * 16), 4);
    this.pos.setUsage(DynamicDrawUsage);
    this.tint.setUsage(DynamicDrawUsage);
    const idx = new Uint32Array(quads * 6);
    for (let i = 0; i < quads; i++) idx.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6);
    g.setAttribute('position', this.pos);
    g.setAttribute('color', this.tint);
    g.setIndex(new BufferAttribute(idx, 1));
    this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, side: 2 }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** Extends wheel `key`'s mark to this point. Alpha 0 lifts the wheel. */
  mark(key: number, x: number, y: number, z: number, alpha: number): void {
    const p = this.last.get(key);
    if (alpha <= 0) { if (p) this.last.delete(key); return; }
    if (!p) { this.last.set(key, { x, y, z, nx: 0, nz: 0 }); return; }
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.45) return;
    if (d > 6) { this.last.set(key, { x, y, z, nx: 0, nz: 0 }); return; }
    const nx = (-dz / d) * WIDTH, nz = (dx / d) * WIDTH;
    if (!p.nx && !p.nz) { p.nx = nx; p.nz = nz; }
    const i = this.head * 4, h = 0.03;
    this.head = (this.head + 1) % this.quads;
    this.pos.setXYZ(i, p.x + p.nx, p.y + h, p.z + p.nz);
    this.pos.setXYZ(i + 1, p.x - p.nx, p.y + h, p.z - p.nz);
    this.pos.setXYZ(i + 2, x - nx, y + h, z - nz);
    this.pos.setXYZ(i + 3, x + nx, y + h, z + nz);
    for (let k = 0; k < 4; k++) this.tint.setXYZW(i + k, 0.002, 0.001, 0.004, alpha);
    for (const a of [this.pos, this.tint]) { a.addUpdateRange(i * a.itemSize, 4 * a.itemSize); a.needsUpdate = true; }
    Object.assign(p, { x, y, z, nx, nz });
    this.laid++;
  }

  clear(): void {
    (this.tint.array as Float32Array).fill(0);
    this.tint.clearUpdateRanges();
    this.tint.needsUpdate = true;
    this.last.clear();
    this.laid = 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicMaterial).dispose();
  }
}
