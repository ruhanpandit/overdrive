import { Color, type DirectionalLight, type HemisphereLight, PointLight, type Scene, Vector3 } from 'three';
import type { Place } from '../../data/film/lang';
import type { Theme } from '../palette';
import { Tween } from './tween';

/** A colour and how bright, then where it comes from. Small lights have a place in the set and a reach in metres. */
interface Rig {
  hemi: [sky: number | Color, ground: number | Color, power: number]; sun: [color: number, power: number, x: number, y: number, z: number]; env: number;
  lamp?: [color: number, power: number, x: number, y: number, z: number, reach: number]; second?: [color: number, power: number, x: number, y: number, z: number, reach: number]; flat?: boolean;
  /** The sun stays where it is. Otherwise it moves round with the camera, so that faces are never dark. */
  fixed?: boolean;
}
const BAY = { lamp: [0xffc46a, 11, 0.1, 2.0, -2.9, 11], second: [0x4fd8f0, 3, 0, 0.3, 1.2, 4.5] } satisfies Partial<Rig>;
/** Every set has its own light, by its own name. The others are asked for by a scene. */
export const RIGS: Record<string, Rig> = {
  // On air: bright, even, magenta and purple, no shadows. Off air: two plain work lights.
  studio: { hemi: [0xffe6fb, 0xa060c8, 2.1], sun: [0xfff2fa, 1.5, 0.1, 0.5, 1], env: 0.35, lamp: [0xff50e0, 16, -3.6, 2.6, -1.4, 10], second: [0x9a5cff, 16, 3.6, 2.6, -1.4, 10], flat: true },
  late: { hemi: [0xb8b4c4, 0x2a2630, 0.4], sun: [0xf4f0e8, 0.55, -0.5, 0.7, 0.8], env: 0.1, lamp: [0xfff4e0, 26, -4.0, 2.3, 0.2, 14], second: [0xfff4e0, 15, 4.2, 2.3, 1.2, 14] },
  // One warm lamp, and a little cyan from the car.
  garage: { hemi: [0xffdca8, 0x3a2a20, 0.6], sun: [0xffe2b8, 1.25, 0.5, 0.75, 0.8], env: 0.12, ...BAY },
  potting: { hemi: [0xe8ffd8, 0x3a5a38, 0.95], sun: [0xfff4d0, 1.5, 0.6, 1, 0.5], env: 0.2, ...BAY }, tent: { hemi: [0xffe0b0, 0x4a3a30, 0.6], sun: [0xffdcb0, 1.2, 0.5, 0.75, 0.8], env: 0.12, lamp: [0xffb45a, 9, 0.1, 2.0, -2.9, 11], second: [0xff7a2c, 3.5, -1.6, 0.6, -1.8, 5] },
  cargo: { hemi: [0xe4ecff, 0x4a4e60, 0.65], sun: [0xf6f8ff, 1.2, 0.5, 0.9, 0.7], env: 0.16, ...BAY },
  // Deep red from above, cold blue from the screens, and Vane's lamp, the only warm thing in the room.
  control: { hemi: [0x9a6070, 0x2a2438, 1.35], sun: [0xff5a4c, 2.1, 0.15, 0.9, 0.55], env: 0.05, fixed: true, lamp: [0x7aa8ff, 13, -0.4, 2.2, -2.3, 8], second: [0xffb45a, 1.9, 3.3, 1.75, 1.7, 4.5] },
  empty: { hemi: [0x3a3848, 0x14121c, 0.6], sun: [0xd8d4e8, 0.8, 0.9, 0.5, 0.6], env: 0.05, fixed: true, lamp: [0xf4e8d0, 12, 4.0, 1.6, 2.4, 8] },
  stage: { hemi: [0xd8b0f0, 0x3a2050, 0.75], sun: [0xfff4ec, 1.7, -0.25, 0.9, 0.9], env: 0.2, lamp: [0xff40e0, 7, -3.4, 3.4, -4.4, 12], second: [0x40d8ff, 7, 3.4, 3.4, -4.4, 12] },
  corridor: { hemi: [0xe8e4f4, 0x3a3648, 0.8], sun: [0xf8f4ff, 1, 0.4, 0.9, 0.8], env: 0.15 }, backstage: { hemi: [0xd8c4f0, 0x2a2238, 0.65], sun: [0xf4ecff, 1, 0.5, 0.8, 0.8], env: 0.12, lamp: [0xffe0b0, 10, 0, 2.4, 1.2, 8] },
  bedroom: { hemi: [0x8a94c8, 0x2a2436, 0.45], sun: [0xc8d4ff, 0.5, 0.5, 0.7, 0.8], env: 0.08, lamp: [0xffc880, 9, 0.6, 1.4, 0.6, 6] }, truck: { hemi: [0xb8c4e8, 0x2a2838, 0.55], sun: [0xe8ecff, 0.9, 0.4, 0.8, 0.9], env: 0.1, lamp: [0xffd8a0, 2.6, -0.75, 1.9, 1.25, 5] },
  cabin: { hemi: [0xe0d8f0, 0x3a3448, 1.1], sun: [0xffe8f0, 1.3, -0.7, 0.5, 0.6], env: 0.15, lamp: [0xff70d0, 0.7, -0.3, 1.4, 1.2, 3] }, ceiling: { hemi: [0x6a6478, 0x201c28, 0.4], sun: [0xc8c4d8, 0.4, 0.3, 1, 0.4], env: 0.06, lamp: [0xff5040, 7, 0, 0.5, 0, 5] },
  /** Bay 6 with a car door open, and the small light inside it on. */
  door: { hemi: [0xffdca8, 0x3a2a20, 0.6], sun: [0xffe2b8, 1.25, 0.5, 0.75, 0.8], env: 0.12, lamp: BAY.lamp, second: [0xffd08a, 5, -0.75, 1.05, 0.5, 3.5] },
  // The truth: plain, with nothing coloured on anybody's face.
  plain: { hemi: [0xfff6e4, 0x5a5048, 0.7], sun: [0xfff0d4, 1.3, 0.4, 0.75, 0.9], env: 0.12, lamp: [0xffe0a8, 7, 0.1, 2.0, -2.9, 11] },
  // One warm side to a face, and the other nearly black.
  side: { hemi: [0x2c4060, 0x0c0c14, 0.3], sun: [0xffa648, 5.5, 0.9, 0.35, 0.45], env: 0.08 },
  /** Lit from underneath, by a lamp on the bench. */
  /** At the workbench, close enough to the lamp to be dazzled by it otherwise. */
  bench: { hemi: [0xffdca8, 0x4a3a30, 0.75], sun: [0xffe2b8, 1.1, 0.5, 0.75, 0.8], env: 0.12, lamp: [0xffc46a, 3, 0.1, 2.1, -3.2, 9], second: [0x4fd8f0, 1.5, 0, 0.3, 1.2, 4.5] },
  below: { hemi: [0xa08468, 0x5a4636, 0.7], sun: [0xffdca8, 0.25, 0.3, 0.3, 0.9], env: 0.06, lamp: [0xffc46a, 1.6, 0.1, 1.0, -3.2, 6] },
  /** The same, for a memory of the harbor. */
  harbor: { hemi: [0x2c4060, 0x0c0c14, 0.3], sun: [0xffa648, 5.5, 0.9, 0.35, 0.45], env: 0.08 },
  // Everything off but what leaks in, and nothing at all.
  dark: { hemi: [0x5a6090, 0x14121c, 0.28], sun: [0x8a94c8, 0.25, 0.4, 0.8, 0.7], env: 0.04 }, off: { hemi: [0x5a6090, 0x14121c, 0.07], sun: [0x8a94c8, 0.05, 0.4, 0.8, 0.7], env: 0.01 },
  lampOnly: { hemi: [0xffd8a0, 0x2a2020, 0.18], sun: [0xffdca8, 0.22, 0.5, 0.75, 0.8], env: 0.04, lamp: [0xffc46a, 13, 0.1, 2.0, -2.9, 12] },
  spot: { hemi: [0xb8a8e0, 0x201830, 0.2], sun: [0xfff8ec, 0.5, -0.1, 1, 0.5], env: 0.06, fixed: true, lamp: [0xfff4e0, 60, 0, 4.6, 0.4, 9] },
  // Outside. On the road the sun is turned to the way the shot faces.
  night: { hemi: [0xc8c4f0, 0x3a3058, 0.9], sun: [0xffeedd, 1.7, 0.5, 0.8, 0.9], env: 0.35 }, dusk: { hemi: [0xffc8a0, 0x4a3048, 1], sun: [0xffb070, 2.2, -0.9, 0.42, 0.5], env: 0.35 }, dawn: { hemi: [0xffe4d0, 0x4a4868, 1], sun: [0xffd8a8, 2.1, 0.9, 0.4, 0.4], env: 0.35 },
  day: { hemi: [0xf0f6ff, 0x5a6070, 1.4], sun: [0xfff8ec, 2.6, 0.5, 0.9, 0.7], env: 0.45 }, sunset: { hemi: [0xff9a70, 0x3a2038, 0.8], sun: [0xff8a40, 2.8, -0.7, 0.28, -0.7], env: 0.3, fixed: true },
};
const c = new Color(), dir = new Vector3(), UP = new Vector3(0, 1, 0);
const rgb = (hex: number | Color, power: number): number[] => { c.set(hex); return [c.r * power, c.g * power, c.b * power]; };
const small = (l?: Rig['lamp']): number[] => (l ? [...rgb(l[0], l[1]), l[2], l[3], l[4], l[5]] : [0, 0, 0, 0, 2, 0, 6]);
const flatten = (r: Rig): number[] => [...rgb(r.hemi[0], r.hemi[2]), ...rgb(r.hemi[1], r.hemi[2]), ...rgb(r.sun[0], r.sun[1]), r.sun[2], r.sun[3], r.sun[4], r.env, ...small(r.lamp), ...small(r.second)];

/** The lights of a cutscene. Two small ones are added for as long as it plays. */
export class Lights {
  private readonly lamps = [new PointLight(0xffffff, 0, 6, 1.6), new PointLight(0xffffff, 0, 6, 1.6)];
  private readonly mix = new Tween(...flatten(RIGS.dark!));
  private readonly dim = new Tween(1);
  private readonly places = [new Tween(0, 0, 0), new Tween(0, 0, 0)];
  private moved = [false, false];
  /** Where the sun is, seen from the middle of the shot. */
  readonly from = new Vector3();
  shadows = true;
  private fixed = false;

  constructor(private readonly scene: Scene, private readonly hemi: HemisphereLight, private readonly sun: DirectionalLight) { scene.add(...this.lamps); }

  begin(place: Place, name: string | undefined, theme: Theme, exposure: number): void {
    const rig = name ? RIGS[name]! : RIGS[place] ?? outdoors(theme, exposure);
    this.mix.set(0, flatten(rig)); this.dim.set(0, [1]); this.moved = [false, false];
    this.shadows = !rig.flat; this.fixed = !!rig.fixed;
  }
  to(t: number, name: string, dur: number): void { const r = RIGS[name]; if (r) this.mix.set(t, flatten(r), dur); }
  level(t: number, k: number, dur: number): void { this.dim.set(t, [k], dur); }
  place(t: number, which: 0 | 1, p: number[], dur: number): void { if (!this.moved[which]) { this.places[which]!.set(t, p); this.moved[which] = true; } else this.places[which]!.set(t, p, dur); }

  /** `put` turns a place in the shot into one in the world, and `way` a direction. */
  update(t: number, put: (x: number, y: number, z: number, out: Vector3) => Vector3, way: (v: Vector3) => Vector3, yaw: number): void {
    const v = this.mix.value(t), k = this.dim.one(t);
    this.hemi.intensity = this.sun.intensity = 1;
    this.hemi.color.setRGB(v[0]! * k, v[1]! * k, v[2]! * k);
    this.hemi.groundColor.setRGB(v[3]! * k, v[4]! * k, v[5]! * k);
    this.sun.color.setRGB(v[6]! * k, v[7]! * k, v[8]! * k);
    this.from.copy(this.fixed ? way(dir.set(v[9]!, v[10]!, v[11]!)) : dir.set(v[9]!, v[10]!, v[11]!).applyAxisAngle(UP, yaw)).normalize();
    this.scene.environmentIntensity = v[12]! * k;
    this.lamps.forEach((l, i) => {
      const o = 13 + i * 7, p = this.moved[i] ? this.places[i]!.value(t) : v.slice(o + 3, o + 6);
      l.intensity = 1;
      l.color.setRGB(v[o]! * k, v[o + 1]! * k, v[o + 2]! * k);
      l.distance = v[o + 6]!;
      put(p[0]!, p[1]!, p[2]!, l.position);
    });
  }
  dispose(): void { this.lamps.forEach((l) => { this.scene.remove(l); l.dispose(); }); }
}
/** Outside, the light of the track itself, with enough on faces to see them. */
function outdoors(t: Theme, exposure: number): Rig {
  const k = 1 / Math.max(0.5, exposure);
  return { hemi: [t.hemi.sky, t.hemi.ground, Math.max(1.1, t.hemi.intensity) * Math.min(1.3, k)], sun: [0xffeedd, 2, 0.5, 0.8, 0.9], env: t.env };
}
