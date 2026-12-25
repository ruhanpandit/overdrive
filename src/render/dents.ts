import { Color, type BufferAttribute, type BufferGeometry } from 'three';
import type { Damage } from '../sim/damage';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bare = new Color(0x17141c);

/**
 * Crumples a baked car body. Offsets depend only on a corner's original place, so shared corners
 * move together and no holes open. Always works from the untouched shape, so damage 0 restores it.
 */
export class Dents {
  private readonly from: Record<'position' | 'normal' | 'color' | 'aSurf', Float32Array>;
  private readonly shown: Damage = { front: 0, rear: 0, left: 0, right: 0 };

  constructor(private readonly body: BufferGeometry) {
    const copy = (k: string) => (body.getAttribute(k).array as Float32Array).slice();
    this.from = { position: copy('position'), normal: copy('normal'), color: copy('color'), aSurf: copy('aSurf') };
  }

  /** Rebuilds only when something changed enough to see. */
  update(d: Damage): void {
    const s = this.shown;
    if (Math.abs(d.front - s.front) + Math.abs(d.rear - s.rear) + Math.abs(d.left - s.left) + Math.abs(d.right - s.right) < 0.015) return;
    Object.assign(s, d);
    const attr = (k: string) => this.body.getAttribute(k) as BufferAttribute;
    const pos = attr('position'), nor = attr('normal'), col = attr('color'), surf = attr('aSurf');
    const P = pos.array, N = nor.array, C = col.array, S = surf.array, { position, normal, color, aSurf } = this.from;
    const box = this.body.boundingBox!, W = box.max.x, F = box.max.z, R = -box.min.z, H = box.max.y;
    let moved = 0;
    for (let i = 0; i < pos.count; i++) {
      const v = i * 3, x = position[v]!, y = position[v + 1]!, z = position[v + 2]!;
      const n1 = Math.sin(x * 5.1 + z * 3.3 + y * 2.1), n2 = Math.sin(y * 7.7 + x * 3.7 - z * 4.3), n3 = Math.sin(x * 9.1 - y * 5.3 + z * 1.7);
      // Facing +Z, the car's right is -X.
      const f = smooth(F * 0.3, F, z) * d.front, r = smooth(R * 0.35, R, -z) * d.rear;
      const l = smooth(W * 0.45, W, x) * d.left, q = smooth(W * 0.45, W, -x) * d.right;
      const hurt = Math.max(f, r, l, q);
      let dx = 0, dy = 0, dz = 0;
      if (hurt > 0.004) {
        dz = -f * (0.38 + 0.26 * n1) + r * (0.3 + 0.22 * n2);
        dx = (q - l) * (0.17 + 0.12 * n2) + (f + r) * 0.1 * n3;
        // Panels buckle upward behind a crushed nose or tail, and nothing sinks into the road.
        dy = (f + r) * (0.1 + 0.16 * n2) * smooth(0.2, H * 0.6, y) - (l + q) * 0.05 * n1;
      }
      P[v] = x + dx;
      P[v + 1] = Math.max(0.06, y + dy);
      P[v + 2] = z + dz;
      const scuff = Math.min(0.85, hurt * smooth(-0.5, 0.7, n1 + n3 * 0.6) * 1.3), dead = hurt > 0.45 + 0.25 * n3 ? 0.06 : 1;
      C[v] = color[v]! + (bare.r - color[v]!) * scuff;
      C[v + 1] = color[v + 1]! + (bare.g - color[v + 1]!) * scuff;
      C[v + 2] = color[v + 2]! + (bare.b - color[v + 2]!) * scuff;
      const u = i * 4;
      S[u] = aSurf[u]! + (0.9 - aSurf[u]!) * scuff;
      // Smashed light strips go out.
      S[u + 2] = aSurf[u + 2]! * dead;
      if (hurt > 0.004) moved |= 1 << i % 3;
      if (i % 3 !== 2) continue;
      const a = v - 6;
      if (moved) {
        const ux = P[a + 3]! - P[a]!, uy = P[a + 4]! - P[a + 1]!, uz = P[a + 5]! - P[a + 2]!, wx = P[a + 6]! - P[a]!, wy = P[a + 7]! - P[a + 1]!, wz = P[a + 8]! - P[a + 2]!;
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, len = Math.hypot(nx, ny, nz) || 1;
        for (let k = 0; k < 9; k += 3) { N[a + k] = nx / len; N[a + k + 1] = ny / len; N[a + k + 2] = nz / len; }
      } else for (let k = 0; k < 9; k++) N[a + k] = normal[a + k]!;
      moved = 0;
    }
    for (const t of [pos, nor, col, surf]) t.needsUpdate = true;
  }
}
