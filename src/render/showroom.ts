import { Color, DirectionalLight, HemisphereLight, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, type Texture } from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { CarId } from '../data/cars';
import { CarView } from './carView';
import type { Models } from './models';
import { PALETTE, THEMES } from './palette';
import type { Renderer } from './renderer';
import { makeEnvironment } from './sky';
import { at, Builder, surfaceMaterial } from './surface';
import { disposeScene } from './world';

/** Car select: a turntable on a dark mirror floor. */
export class Showroom {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(32, 16 / 9, 0.1, 100);
  private car: CarView | null = null;
  private carId: CarId | null = null;
  private angle = 0.6;
  private readonly env: { texture: Texture; dispose: () => void };
  private readonly floor: Reflector;

  constructor(private readonly models: Models, renderer: Renderer) {
    this.env = makeEnvironment(renderer.gl, THEMES.city, 1.3);
    this.scene.environment = this.env.texture;
    this.scene.background = new Color(PALETTE.black);
    this.scene.add(new HemisphereLight(0xa9b4ff, 0x401050, 1.2));
    const key = new DirectionalLight(0xffffff, 2.2), rim = new DirectionalLight(0xff60ff, 1.6);
    key.position.set(4, 6, 5);
    rim.position.set(-5, 3, -5);
    this.scene.add(key, rim);

    this.floor = new Reflector(new PlaneGeometry(40, 40), {
      textureWidth: 1024, textureHeight: 1024, clipBias: 0.002, multisample: 0,
      shader: {
        name: 'MirrorFloor',
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
        vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vP; void main() { vUv = textureMatrix * vec4(position, 1.0); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vP;
          void main() {
            vec2 uv = vUv.xy / vUv.w; vec3 c = vec3(0.0);
            for (int i = -2; i <= 2; i++) c += texture2D(tDiffuse, uv + vec2(float(i) * 0.0016, 0.0)).rgb;
            float r = length(vP.xy);
            vec3 pool = vec3(0.05, 0.035, 0.11) * exp(-r * r * 0.05);
            gl_FragColor = vec4(c / 5.0 * 0.4 * smoothstep(13.0, 4.0, r) + pool, 1.0);
          }`,
      },
    });
    this.floor.rotation.x = -Math.PI / 2;
    this.scene.add(this.floor);

    // Turntable ring and back-wall light bars.
    const b = new Builder(), ring = 48;
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI * 2;
      b.box(0.39, 0.025, 0.045, { color: i < ring / 2 ? PALETTE.cyan : PALETTE.magenta, glow: 2 }, at(Math.sin(a) * 3.1, 0.013, Math.cos(a) * 3.1, a));
    }
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 2.7;
      b.box(0.09, 5.2 - Math.abs(i - 4) * 0.55, 0.05, { color: i % 2 ? PALETTE.magenta : PALETTE.cyan, glow: 0.7 }, at(x, 2.7, -10, 0, 0, -0.35));
    }
    this.scene.add(new Mesh(b.build(), surfaceMaterial()));
  }

  show(id: CarId): void {
    if (this.carId === id) return;
    this.car?.dispose();
    this.carId = id;
    this.car = new CarView(this.models, id).addTo(this.scene);
    this.car.setHalo(false);
  }

  update(dt: number): void {
    this.angle += dt * 0.45;
    const w = window.innerWidth, h = window.innerHeight, back = Math.max(1, 1.5 / (w / Math.max(1, h)));
    this.camera.position.set(0, 1.75 * back, 11.2 * back);
    this.camera.lookAt(0, 0.35, 0);
    // Slide the picture left so the car clears the stats panel.
    this.camera.setViewOffset(w, h, w > 900 ? w * 0.12 : 0, w > 900 ? h * 0.05 : h * 0.12, w, h);
    if (this.car) {
      this.car.root.rotation.y = this.angle;
      this.car.update({ speed: 0, steer: Math.sin(this.angle * 0.7) * 0.5, yawRate: 0, accel: 0, braking: false, boosting: false, dt });
    }
  }

  setAngle(a: number): void {
    this.angle = a;
  }

  dispose(): void {
    this.car?.dispose();
    this.env.dispose();
    this.floor.dispose();
    (this.floor.material as ShaderMaterial).dispose();
    disposeScene(this.scene);
  }
}
