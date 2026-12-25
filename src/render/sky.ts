import {
  BackSide, BoxGeometry, Color, FogExp2, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, Vector4,
  type Texture, type WebGLRenderer,
} from 'three';
import { PALETTE, type Theme } from './palette';

function skyMaterial(t: Theme): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uFog: { value: t.fog }, uMid: { value: t.skyMid }, uTop: { value: t.skyTop }, uStars: { value: t.stars },
      uSunDir: { value: new Vector3(...t.sun.dir).normalize() }, uSun: { value: t.sun.color }, uDisc: { value: t.sun.disc },
      uAurora: { value: t.aurora ?? 0 }, uPlanet: { value: t.planet ? new Vector4(...new Vector3(...t.planet.dir).normalize().toArray(), Math.sin(t.planet.size)) : new Vector4() },
    },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir;
      uniform vec3 uFog, uMid, uTop, uSun, uSunDir; uniform float uStars, uDisc, uAurora; uniform vec4 uPlanet;
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(uFog, uMid, smoothstep(0.02, 0.32, h));
        c = mix(c, uTop, smoothstep(0.25, 0.85, h));
        vec3 cell = floor(d * 180.0);
        float star = step(0.9965, hash(cell)) * (1.0 - smoothstep(0.0, 0.45, length(fract(d * 180.0) - 0.5)));
        c += star * uStars * smoothstep(0.12, 0.5, h);
        if (uAurora > 0.0) {
          float a = atan(d.z, d.x);
          for (float k = 0.0; k < 3.0; k++) {
            float y = h - 0.16 - k * 0.15 - sin(a * 3.0 + k * 2.1) * 0.07 - sin(a * 8.0 + k) * 0.025;
            float rays = 0.55 + 0.45 * sin(a * 70.0 + sin(a * 11.0 + k) * 7.0);
            float curtain = smoothstep(0.0, 0.025, y) * exp(-max(y, 0.0) * 8.0) * rays * (0.5 + 0.5 * sin(a * 2.0 + k * 1.7));
            c += mix(vec3(0.1, 1.0, 0.55), vec3(0.55, 0.2, 1.0), clamp(y * 5.0 + k * 0.15, 0.0, 1.0)) * curtain * 0.55 * uAurora;
          }
        }
        if (uPlanet.w > 0.0 && dot(d, uPlanet.xyz) > 0.0) {
          vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), uPlanet.xyz)), up = cross(uPlanet.xyz, right);
          vec2 q = vec2(dot(d, right), dot(d, up)) / uPlanet.w;
          float r = length(q), z = sqrt(max(0.0, 1.0 - r * r));
          vec3 n = right * q.x + up * q.y - uPlanet.xyz * z;
          float day = smoothstep(-0.15, 0.7, dot(n, normalize(vec3(uSunDir.x, uSunDir.y, uSunDir.z))));
          float t = q.y * 1.1 + q.x * 0.35, wob = sin(q.x * 5.0 + t * 9.0) * 0.05;
          float bands = sin((t + wob) * 16.0) * 0.5 + sin((t + wob) * 37.0) * 0.25;
          vec3 face = mix(vec3(0.16, 0.2, 0.75), vec3(0.75, 0.35, 0.85), smoothstep(-0.6, 0.6, bands));
          float edge = fwidth(r) + 0.002, inside = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, r);
          c = mix(c, face * (0.03 + 0.75 * day) + vec3(0.2, 0.5, 1.0) * pow(1.0 - z, 3.0) * day * 0.8, inside);
          c += vec3(0.18, 0.4, 1.0) * exp(-max(r - 1.0, 0.0) * 14.0) * (1.0 - inside) * 0.4 * smoothstep(-0.6, 0.6, dot(normalize(q), vec2(dot(uSunDir, right), dot(uSunDir, up))));
        }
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
