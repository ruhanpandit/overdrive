import { DepthTexture, ShaderMaterial, UnsignedIntType, type PerspectiveCamera, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Look } from './stage/director';

/** What a film camera adds: things out of focus, grain, colour, and fades. Only on while a cutscene plays. */
export class FilmPass extends Pass {
  private readonly material = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      tDiffuse: { value: null }, tDepth: { value: null }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uAspect: { value: 1 }, uTime: { value: 0 },
      uFocus: { value: 3 }, uBlur: { value: 0 }, uBlack: { value: 0 }, uWhite: { value: 0 }, uGrain: { value: 0 }, uGreen: { value: 0 }, uTear: { value: 0 }, uGrey: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D tDiffuse; uniform highp sampler2D tDepth;
      uniform float uNear, uFar, uAspect, uTime, uFocus, uBlur, uBlack, uWhite, uGrain, uGreen, uTear, uGrey;
      float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      float far(vec2 uv) { float z = texture2D(tDepth, uv).x; return uNear * uFar / (uFar - z * (uFar - uNear)); }
      float soft(float d) { return clamp(abs(1.0 - uFocus / d) * 1.35 - 0.12, 0.0, 1.0) * uBlur; }
      void main() {
        vec2 uv = vUv;
        if (uTear > 0.0) {
          float band = floor(uv.y * 26.0 + uTime * 9.0), jump = hash(vec2(band, floor(uTime * 18.0)));
          uv.x = fract(uv.x + (jump - 0.5) * 0.28 * uTear * step(0.45, jump));
          uv.y = fract(uv.y + floor(uTime * 7.0) * 0.13 * uTear * step(0.75, uTear));
        }
        vec3 c = texture2D(tDiffuse, uv).rgb;
        if (uBlur > 0.0) {
          float d = far(uv), own = soft(d), total = 1.0;
          for (float i = 1.0; i < 37.0; i++) {
            float a = i * 2.39996, r = sqrt(i / 36.0) * 0.02 * uBlur;
            vec2 at = uv + vec2(cos(a) / uAspect, sin(a)) * r;
            float od = far(at), theirs = soft(od), reach = r / 0.02;
            // Something sharp must not smear over what is behind it, and something near may spread over what is sharp.
            float w = smoothstep(reach - 0.12, reach + 0.05, od > d ? min(theirs, own) : theirs);
            c += min(texture2D(tDiffuse, at).rgb, vec3(6.0)) * w; total += w;
          }
          c /= total;
        }
        float grey = dot(c, vec3(0.3, 0.59, 0.11));
        c = mix(c, vec3(grey), uGrey);
        if (uGreen > 0.0) { c = mix(c, pow(c, vec3(1.35)) * 1.25, uGreen); c += vec3(-0.004, 0.012, 0.002) * uGreen * (1.0 - smoothstep(0.0, 0.5, grey)); c *= mix(vec3(1.0), vec3(1.0, 1.05, 0.94), uGreen); }
        float n = hash(floor(vUv * vec2(960.0, 540.0)) + fract(floor(uTime * 24.0) * 0.137)) - 0.5;
        c *= 1.0 + n * 0.75 * uGrain; c += n * 0.018 * uGrain;
        if (uTear > 0.0) c = mix(c, vec3(hash(vUv * vec2(300.0, 200.0) + uTime)) * 0.5, uTear * 0.45);
        c = mix(c, vec3(1.7, 1.66, 1.6), uWhite);
        gl_FragColor = vec4(max(c, 0.0) * (1.0 - uBlack), 1.0);
      }`,
  });
  private readonly quad = new FullScreenQuad(this.material);
  camera: PerspectiveCamera | null = null;
  constructor() { super(); this.enabled = false; }

  /** Depth is only kept while the pass is on. */
  static keepDepth(t: WebGLRenderTarget, on: boolean): void {
    if (!!t.depthTexture === on) return;
    if (on) { t.depthTexture = new DepthTexture(t.width, t.height); t.depthTexture.type = UnsignedIntType; } else { t.depthTexture!.dispose(); t.depthTexture = null; }
    t.dispose();
  }
  apply(l: Look, time: number, deep: boolean): void {
    const u = this.material.uniforms;
    Object.entries({ uFocus: l.focus, uBlur: deep ? l.blur : 0, uBlack: l.black, uWhite: l.white, uGrain: l.grain, uGreen: l.green, uTear: l.tear, uGrey: l.grey, uTime: time % 100 }).forEach(([k, v]) => { u[k]!.value = v; });
  }
  override render(gl: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget): void {
    const u = this.material.uniforms;
    u.tDiffuse!.value = read.texture; u.tDepth!.value = read.depthTexture;
    if (this.camera) { u.uNear!.value = this.camera.near; u.uFar!.value = this.camera.far; u.uAspect!.value = this.camera.aspect; }
    gl.setRenderTarget(this.renderToScreen ? null : write);
    this.quad.render(gl);
  }
  override dispose(): void { this.material.dispose(); this.quad.dispose(); }
}
