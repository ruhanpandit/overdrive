import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Matrix4, MeshStandardMaterial, Quaternion, Vector3, Euler,
  type ColorRepresentation,
} from 'three';

/**
 * One material for all solid props and cars. Colour, roughness, metalness and glow live in vertex
 * attributes, so a whole car body or a stretch of roadside is a single draw call.
 */
export interface Finish {
  color: ColorRepresentation;
  rough?: number;
  metal?: number;
  /** Emissive strength. Above 1 blooms. */
  glow?: number;
  /** Multiplied by the material's `uSignal` uniform (brake lights). */
  signal?: boolean;
}

export type SurfaceMaterial = MeshStandardMaterial & { uSignal: { value: number }; /** Brightness of everything that glows. */ uNeon: { value: number } };

export function surfaceMaterial(): SurfaceMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }) as SurfaceMaterial;
  m.uSignal = { value: 1 };
  m.uNeon = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uSignal = m.uSignal;
    s.uniforms.uNeon = m.uNeon;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSurf;\nvarying vec4 vSurf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSurf;\nuniform float uSignal, uNeon;')
      .replace('#include <color_fragment>', `
        vec3 paint = vColor.rgb;
        diffuseColor.rgb *= paint * (1.0 - step(0.01, vSurf.z));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += paint * abs(vSurf.z) * uNeon * mix(1.0, uSignal, vSurf.w);');
  };
  m.customProgramCacheKey = () => 'surface';
  return m;
}

const tmpColor = new Color();
const v = new Vector3();

/** Collects triangles into one flat-shaded geometry for `surfaceMaterial`. */
export class Builder {
  /** `lit` keeps the light on things that glow only a little, such as paper. Otherwise anything that glows ignores the light. */
  constructor(private readonly lit = false) {}
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private surf: number[] = [];

  get empty(): boolean {
    return this.pos.length === 0;
  }

  private paint(f: Finish): void {
    tmpColor.set(f.color);
    this.col.push(tmpColor.r, tmpColor.g, tmpColor.b);
    const glow = f.glow ?? 0;
    this.surf.push(f.rough ?? 0.6, f.metal ?? 0, this.lit && glow < 0.6 ? -glow : glow, f.signal ? 1 : 0);
  }

  tri(a: Vector3, b: Vector3, c: Vector3, f: Finish): this {
    const n = v.subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize();
    for (const p of [a, b, c]) {
      this.pos.push(p.x, p.y, p.z);
      this.nor.push(n.x, n.y, n.z);
      this.paint(f);
    }
    return this;
  }

  /** Corners in counter-clockwise order seen from the front. */
  quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, f: Finish): this {
    return this.tri(a, b, c, f).tri(a, c, d, f);
  }

  geometry(g: BufferGeometry, f: Finish, m?: Matrix4): this {
    const src = g.index ? g.toNonIndexed() : g;
    const p = src.getAttribute('position'), n = src.getAttribute('normal');
    const nm = m ? new Matrix4().extractRotation(m) : null;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (m) v.applyMatrix4(m);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i);
      if (nm) v.applyMatrix4(nm);
      this.nor.push(v.x, v.y, v.z);
      this.paint(f);
    }
    if (src !== g) src.dispose();
    return this;
  }

  box(w: number, h: number, d: number, f: Finish, m?: Matrix4): this {
    const g = new BoxGeometry(w, h, d);
    this.geometry(g, f, m);
    g.dispose();
    return this;
  }

  cylinder(rTop: number, rBottom: number, h: number, sides: number, f: Finish, m?: Matrix4): this {
    const g = new CylinderGeometry(rTop, rBottom, h, sides);
    this.geometry(g, f, m);
    g.dispose();
    return this;
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('aSurf', new BufferAttribute(new Float32Array(this.surf), 4));
    g.computeBoundingSphere();
    return g;
  }
}

export const at = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1): Matrix4 =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), new Vector3(s, s, s));
