import { Color, type FogExp2, type Mesh, type Scene, type ShaderMaterial } from 'three';
import type { Theme } from '../palette';
import type { SurfaceMaterial } from '../surface';

/** Times of day a scene can ask for by the name of its light. Every track is raced at its own hour, so these only last as long as a take. */
interface Hour { fog: Color; mid: Color; top: Color; stars: number; thick: number; neon: number; empty: boolean }
const c = (hex: number, k = 1): Color => new Color(hex).multiplyScalar(k);
export const HOURS: Record<string, Hour> = {
  // Flat and pale, the only plain daylight there is.
  day: { fog: c(0xc4ccd8, 0.75), mid: c(0xa8bcd4, 0.75), top: c(0x7c9cc4, 0.7), stars: 0, thick: 0.0018, neon: 0.12, empty: true },
  harbor: { fog: c(0x0f5f78, 0.42), mid: c(0x123a6a, 0.45), top: c(0x050a18), stars: 0.3, thick: 0.02, neon: 1, empty: false },
  dawn: { fog: c(0xd8b8c0, 0.62), mid: c(0x9a9cb8, 0.55), top: c(0x4c5880, 0.5), stars: 0.05, thick: 0.004, neon: 0.55, empty: true },
  dusk: { fog: c(0xd9583f, 0.5), mid: c(0x8c2f7a, 0.55), top: c(0x1c1250), stars: 0.25, thick: 0.0024, neon: 0.8, empty: false },
  sunset: { fog: c(0xff8a5c, 0.6), mid: c(0xb85a90, 0.6), top: c(0x2c2470), stars: 0.1, thick: 0.0018, neon: 0.7, empty: false },
};

/** Changes the hour, or with no name puts back the track's own. */
export class Clockwork {
  private readonly own: Color[];
  private changed = false;
  constructor(private readonly scene: Scene, private readonly sky: Mesh, private readonly theme: Theme, private readonly surface: SurfaceMaterial) { this.own = [theme.strip, theme.railL, theme.railR].map((x) => x.clone()); }

  set(name?: string): void {
    const h = name ? HOURS[name] : undefined;
    if (!h && !this.changed) return;
    this.changed = !!h;
    const { theme: t } = this, u = (this.sky.material as ShaderMaterial).uniforms, fog = this.scene.fog as FogExp2, neon = h?.neon ?? 1;
    u.uFog!.value = h?.fog ?? t.fog; u.uMid!.value = h?.mid ?? t.skyMid; u.uTop!.value = h?.top ?? t.skyTop; u.uStars!.value = h?.stars ?? t.stars;
    u.uAurora!.value = h ? 0 : t.aurora ?? 0;
    fog.color.copy(h?.fog ?? t.fog); fog.density = h?.thick ?? t.fogDensity;
    this.surface.uNeon.value = neon;
    // The road's shader holds on to these very colours.
    [t.strip, t.railL, t.railR].forEach((x, i) => x.copy(this.own[i]!).multiplyScalar(neon));
    this.scene.traverse((o) => { if (o.name === 'crowd') o.visible = !h?.empty; });
  }
}
