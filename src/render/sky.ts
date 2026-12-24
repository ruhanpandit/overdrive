import {
  BackSide, BoxGeometry, Color, FogExp2, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3,
  type Texture, type WebGLRenderer,
} from 'three';
import { PALETTE, type Theme } from './palette';

function skyMaterial(t: Theme): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uFog: { value: t.fog }, uMid: { value: t.skyMid }, uTop: { value: t.skyTop }, uStars: { value: t.stars },
      uSunDir: { value: new Vector3(...t.sun.dir).normalize() }, uSun: { value: t.sun.color }, uDisc: { value: t.sun.disc },
    },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir;
      uniform vec3 uFog, uMid, uTop, uSun, uSunDir; uniform float uStars, uDisc;
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(uFog, uMid, smoothstep(0.02, 0.32, h));
        c = mix(c, uTop, smoothstep(0.25, 0.85, h));
        vec3 cell = floor(d * 180.0);
        float star = step(0.9965, hash(cell)) * (1.0 - smoothstep(0.0, 0.45, length(fract(d * 180.0) - 0.5)));
        c += star * uStars * smoothstep(0.12, 0.5, h);
        float s = dot(d, uSunDir);
        if (uDisc > 0.5) {
          c += uSun * (pow(max(s, 0.0), 24.0) * 0.35 + pow(max(s, 0.0), 220.0) * 0.5);
          float disc = smoothstep(0.9905, 0.9912, s);
          float y = (d.y - uSunDir.y) * 9.0;
          float bands = y < 0.35 ? smoothstep(0.0, 0.12, abs(fract(y * 4.0) - 0.5) - mix(0.24, 0.02, clamp(y + 0.9, 0.0, 1.0))) : 1.0;
          vec3 face = mix(vec3(1.5, 0.22, 0.5), vec3(2.2, 1.1, 0.25), smoothstep(-0.7, 0.9, y));
          c = mix(c, face, disc * bands);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

export function addSky(scene: Scene, t: Theme): Mesh {
  const sky = new Mesh(new SphereGeometry(1, 32, 20), skyMaterial(t));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  scene.fog = new FogExp2(new Color().copy(t.fog), t.fogDensity);
  return sky;
}

/** Reflection map: the sky plus rows of glowing panels, so car paint picks up window-like shapes. */
export function makeEnvironment(renderer: WebGLRenderer, t: Theme, panels = 1): { texture: Texture; dispose: () => void } {
  const scene = new Scene();
  const sky = new Mesh(new SphereGeometry(50, 24, 16), skyMaterial(t));
  scene.add(sky);
  const box = new BoxGeometry(1, 1, 1);
  const mats = [PALETTE.windowPink, PALETTE.windowBlue, PALETTE.magenta, PALETTE.cyan].map((c) => {
    const m = new MeshBasicMaterial({ fog: false });
    m.color.set(c).multiplyScalar(2.2 * panels);
    return m;
  });
  const dark = new MeshBasicMaterial({ color: 0x020106 });
  const floor = new Mesh(box, dark);
  floor.scale.set(80, 1, 80);
  floor.position.y = -4;
  scene.add(floor);
  if (panels > 0) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, row = i % 4;
      const m = new Mesh(box, mats[(i * 7 + row) % 4]!);
      m.position.set(Math.cos(a) * 20, 1.5 + row * 3.2, Math.sin(a) * 20);
      m.scale.set(1.6, 1.4, 1.6);
      scene.add(m);
    }
  }
  const gen = new PMREMGenerator(renderer);
  const target = gen.fromScene(scene, 0.015, 0.1, 100);
  gen.dispose();
  box.dispose();
  mats.forEach((m) => m.dispose());
  dark.dispose();
  sky.geometry.dispose();
  (sky.material as ShaderMaterial).dispose();
  return { texture: target.texture, dispose: () => target.dispose() };
}
