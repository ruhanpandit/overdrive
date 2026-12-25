import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, NormalBlending, Points, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';

/** Fixed pool of soft round sprites. Used for tyre smoke and sparks. */
export class Particles {
  readonly points: Points;
  private readonly pos: BufferAttribute;
  private readonly look: BufferAttribute;
  private readonly tint: BufferAttribute;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly span: Float32Array;
  private readonly size: Float32Array;
  private readonly alpha: Float32Array;
  private head = 0;
  alive = 0;

  constructor(private readonly count: number, private readonly opts: { additive: boolean; gravity: number; drag: number; grow: number }) {
    const g = new BufferGeometry(), dyn = (n: number) => { const a = new BufferAttribute(new Float32Array(count * n), n); a.setUsage(DynamicDrawUsage); return a; };
    this.pos = dyn(3);
    this.look = dyn(2);
    this.tint = dyn(3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.span = new Float32Array(count).fill(1);
    this.size = new Float32Array(count);
    this.alpha = new Float32Array(count);
    g.setAttribute('position', this.pos);
    g.setAttribute('aLook', this.look);
    g.setAttribute('aTint', this.tint);
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: opts.additive ? AdditiveBlending : NormalBlending, fog: true,
      uniforms: UniformsUtils.merge([UniformsLib.fog, { uScale: { value: 600 } }]),
      vertexShader: `attribute vec2 aLook; attribute vec3 aTint; uniform float uScale; varying float vA; varying vec3 vT;
        #include <fog_pars_vertex>
        void main() { vA = aLook.y; vT = aTint; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition; gl_PointSize = min(aLook.x * uScale / max(0.5, -mvPosition.z), 420.0);
          if (aLook.y <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          #include <fog_vertex>
        }`,
      fragmentShader: `varying float vA; varying vec3 vT;
        #include <fog_pars_fragment>
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - d); gl_FragColor = vec4(vT, vA * a * ${opts.additive ? '1.0' : 'a'});
          #include <fog_fragment>
        }`,
    });
    this.points = new Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, alpha: number, color: Color): void {
    const i = this.head;
    this.head = (i + 1) % this.count;
    this.pos.setXYZ(i, x, y, z);
    this.vel.set([vx, vy, vz], i * 3);
    this.tint.setXYZ(i, color.r, color.g, color.b);
    this.life[i] = this.span[i] = life;
    this.size[i] = size;
    this.alpha[i] = alpha;
    this.tint.needsUpdate = true;
  }

  update(dt: number, viewportHeight: number): void {
    const { gravity, drag, grow } = this.opts, keep = Math.exp(-drag * dt);
    this.alive = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.life[i]! <= 0) { this.look.setXY(i, 0, 0); continue; }
      this.life[i]! -= dt;
      const f = Math.max(0, this.life[i]! / this.span[i]!), v = i * 3;
      this.vel[v]! *= keep;
      this.vel[v + 1] = this.vel[v + 1]! * keep - gravity * dt;
      this.vel[v + 2]! *= keep;
      this.pos.setXYZ(i, this.pos.getX(i) + this.vel[v]! * dt, this.pos.getY(i) + this.vel[v + 1]! * dt, this.pos.getZ(i) + this.vel[v + 2]! * dt);
      this.look.setXY(i, this.size[i]! * (1 + grow * (1 - f)), this.alpha[i]! * f);
      this.alive++;
    }
    this.pos.needsUpdate = this.look.needsUpdate = true;
    (this.points.material as ShaderMaterial).uniforms.uScale!.value = viewportHeight * 0.9;
    this.points.visible = this.alive > 0;
  }

  clear(): void {
    this.life.fill(0);
    this.alive = 0;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as ShaderMaterial).dispose();
  }
}
