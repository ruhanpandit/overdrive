import type { Track } from '../sim/track';
import type { ThemeId } from '../data/tracks';
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial } from 'three';
import type { Theme } from './palette';

const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
}
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Ground height and road clearance anywhere on the map. Both come from the track samples. */
export class Ground {
  private readonly pts: { x: number; z: number; y: number; h: number }[] = [];
  readonly bounds: { x0: number; x1: number; z0: number; z1: number; cx: number; cz: number };

  constructor(track: Track, private readonly theme: ThemeId) {
    for (let i = 0; i < track.n; i += 3) {
      const s = track.samples[i]!;
      this.pts.push({ x: s.x, z: s.z, y: s.y, h: s.w / 2 });
    }
    const xs = this.pts.map((p) => p.x), zs = this.pts.map((p) => p.z);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    this.bounds = { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
  }

  /** Distance to the nearest wall of ANY part of the track. Negative on the road. */
  clearance(x: number, z: number): number {
    let best = Infinity;
    for (const p of this.pts) best = Math.min(best, Math.hypot(p.x - x, p.z - z) - p.h);
    return best;
  }

  sample(x: number, z: number): { y: number; clear: number } {
    let best = Infinity, sum = 0, weight = 0;
    for (const p of this.pts) {
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
      best = Math.min(best, Math.sqrt(d2) - p.h);
      const w = 1 / (d2 * d2 + 1);
      sum += p.y * w;
      weight += w;
    }
    let y = sum / weight - 0.35;
    if (this.theme === 'desert') {
      const dunes = noise(x * 0.018, z * 0.018) * 7 + noise(x * 0.05, z * 0.05) * 2.4;
      const ridge = 1 - Math.abs(noise(x * 0.0065 + 7, z * 0.0065) * 2 - 1);
      const detail = 1 - Math.abs(noise(x * 0.02, z * 0.02 + 3) * 2 - 1);
      y += (dunes - 2) * smooth(6, 60, best);
      y += (ridge * ridge * 120 + detail * 26 * ridge) * smooth(70, 330, best);
    }
    return { y, clear: best };
  }

  heightAt(x: number, z: number): number {
    return this.sample(x, z).y;
  }

  mesh(cell: number, margin: number): BufferGeometry {
    const { x0, x1, z0, z1 } = this.bounds;
    const nx = Math.ceil((x1 - x0 + margin * 2) / cell), nz = Math.ceil((z1 - z0 + margin * 2) / cell);
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), clear = new Float32Array((nx + 1) * (nz + 1));
    let v = 0;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, v++) {
      const x = x0 - margin + i * cell, z = z0 - margin + j * cell, s = this.sample(x, z);
      pos[v * 3] = x;
      pos[v * 3 + 1] = s.y;
      pos[v * 3 + 2] = z;
      clear[v] = s.clear;
    }
    const idx = new Uint32Array(nx * nz * 6);
    let q = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.set([a, c, b, b, c, d], q);
      q += 6;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aClear', new BufferAttribute(clear, 1));
    g.setIndex(new BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }
}

export function groundMaterial(theme: ThemeId, t: Theme): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: t.ground, roughness: 0.95, metalness: 0, flatShading: theme === 'desert' });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = { value: new Color().copy(t.strip).multiplyScalar(t.groundGlow) };
    s.uniforms.uLine = { value: new Color().copy(t.railL).multiplyScalar(theme === 'city' ? 0.05 : 0) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aClear; varying float vClear; varying vec3 vPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClear = aClear; vPos = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vClear; varying vec3 vPos; uniform vec3 uGlow, uLine;')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += uGlow * exp(-max(vClear, 0.0) * 0.3);
        vec2 g = abs(fract(vPos.xz / 24.0) - 0.5) * 24.0;
        vec2 w = fwidth(vPos.xz);
        vec2 l = 1.0 - smoothstep(vec2(0.0), vec2(0.16) + w, 12.0 - g);
        totalEmissiveRadiance += uLine * max(l.x, l.y);`);
  };
  m.customProgramCacheKey = () => `ground-${theme}`;
  return m;
}
