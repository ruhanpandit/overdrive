import { ACESFilmicToneMapping, Color, HalfFloatType, PCFShadowMap, SRGBColorSpace, Vector2, WebGLRenderer, WebGLRenderTarget, type Camera, type PerspectiveCamera, type Scene } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { FilmPass } from './filmPass';
import type { Look } from './stage/director';

export type QualityLevel = 'low' | 'medium' | 'high';
const EXPOSURE = 1.05;

export interface QualityPreset { pixelRatio: number; bloomScale: number; shadow: number; density: number; far: number; samples: number }

export const QUALITY: Record<QualityLevel, QualityPreset> = {
  low: { pixelRatio: 0.7, bloomScale: 0.35, shadow: 0, density: 0.5, far: 900, samples: 0 },
  medium: { pixelRatio: 1, bloomScale: 0.5, shadow: 1024, density: 0.8, far: 1600, samples: 0 },
  high: { pixelRatio: 2, bloomScale: 0.75, shadow: 2048, density: 1, far: 2600, samples: 4 },
};

export class Renderer {
  readonly gl: WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly scenePass: RenderPass;
  private readonly bloom: UnrealBloomPass;
  private readonly film = new FilmPass();
  level: QualityLevel = 'medium';
  height = 1;
  onContextLost: () => void = () => {};
  /** Runs after three.js has reset itself. Everything on the GPU must be built again. */
  onContextRestored: () => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = EXPOSURE;
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.info.autoReset = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.onContextLost(); });
    canvas.addEventListener('webglcontextrestored', () => this.onContextRestored());

    this.composer = new EffectComposer(this.gl, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
    this.scenePass = new RenderPass(undefined as unknown as Scene, undefined as unknown as Camera);
    this.bloom = new UnrealBloomPass(new Vector2(1, 1), 0.5, 0.5, 1);
    // The stock filter tests luminance, which rates magenta far below cyan. Testing the brightest
    // channel makes "emissive above 1" mean the same thing for every neon colour.
    const high = this.bloom.materialHighPassFilter;
    high.fragmentShader = high.fragmentShader.replace(/float v = luminance\([^;]*;/, 'float v = max(texel.r, max(texel.g, texel.b));');
    high.needsUpdate = true;
    this.composer.addPass(this.scenePass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.film);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(new FXAAPass());
    this.resize();
  }

  get preset(): QualityPreset {
    return QUALITY[this.level];
  }

  setQuality(level: QualityLevel): void {
    this.level = level;
    this.resize();
  }

  resize(): void {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight), q = this.preset;
    const ratio = q.pixelRatio <= 1 ? Math.min(1, window.devicePixelRatio) * q.pixelRatio : Math.min(q.pixelRatio, window.devicePixelRatio);
    this.gl.shadowMap.enabled = q.shadow > 0;
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(w, h, false);
    for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) if (t.samples !== q.samples) { t.samples = q.samples; t.dispose(); }
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.bloom.setSize(w * ratio * q.bloomScale, h * ratio * q.bloomScale);
    this.height = h * ratio;
  }

  /** `look` is only given while a cutscene plays. */
  render(scene: Scene, camera: Camera, exposure = 1, look: Look | null = null, time = 0): void {
    if (this.film.enabled !== !!look) {
      this.film.enabled = !!look;
      for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) FilmPass.keepDepth(t, !!look);
    }
    if (look) { this.film.camera = camera as PerspectiveCamera; this.film.apply(look, time, this.level !== 'low'); }
    this.gl.toneMappingExposure = EXPOSURE * exposure;
    this.scenePass.scene = scene;
    this.scenePass.camera = camera;
    this.gl.info.reset();
    this.composer.render();
  }

  clear(): void {
    this.gl.setClearColor(new Color(0));
    this.gl.clear();
  }

  info() {
    const { render, memory, programs } = this.gl.info;
    return { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0, level: this.level };
  }
}

export function hasWebGL2(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}
