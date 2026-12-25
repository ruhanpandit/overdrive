import { BoxGeometry, Group, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type Object3D } from 'three';
import { GESTURES, type Face, type Gesture, type Grip, type Hand, type Pose } from '../../data/film/lang';
import { at, Builder, type Finish, type SurfaceMaterial } from '../surface';
import { DROP, MASKS, REACH, STANCES } from './body';
import { AS, LOOKS, type Look } from './looks';
import { smooth, Tween } from './tween';

/** A box whose top and bottom differ in size, the basic shape of everybody. Its base sits at `y`. */
export function block(b: Builder, top: [number, number], bottom: [number, number], h: number, f: Finish, x: number, y: number, z: number, m?: Matrix4): void {
  const g: BufferGeometry = new BoxGeometry(1, 1, 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [w, d] = p.getY(i) > 0 ? top : bottom;
    p.setXYZ(i, p.getX(i) * w + x, (p.getY(i) + 0.5) * h + y, p.getZ(i) * d + z);
  }
  // Normals again, because the sides now lean.
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  b.geometry(flat, f, m);
  flat.dispose();
  g.dispose();
}

/** Where a hand or a pair of eyes is going: a point in the world that may move, or a place on the body. */
export type Aim = (out: Vector3) => boolean;
interface Arm { upper: Group; fore: Group; hand: Group; fingers: Group; index: Group; thumb: Group; side: number; from: Vector3; now: Vector3; goal: { body?: Vector3; world?: Aim }; way: Tween; curl: Tween; point: Tween }

const UPPER = 0.28, FORE = 0.34, CURL: Record<Grip, [fingers: number, index: number]> = { loose: [0.45, 0.35], flat: [0.03, 0.03], fist: [1.75, 1.75], point: [1.75, 0], grip: [1.25, 1.15], spread: [-0.12, -0.12], two: [1.0, 0] };
const n = new Vector3(), pole = new Vector3(), elbow = new Vector3(), ax = new Vector3(), ay = new Vector3(), az = new Vector3(), v = new Vector3(), basis = new Matrix4(), q = new Quaternion(), qa = new Quaternion();

/** One blocky person, 1.78 m tall, feet at the origin, facing +Z. */
export class Person {
  readonly root = new Group();
  /** Everything above the ground, moved as one when somebody sits or lies down. */
  private readonly rig = new Group();
  readonly head = new Group();
  readonly torso = new Group();
  /** Things that can be put on and taken off. */
  private readonly worn = new Map<string, Object3D>();
  private readonly face: { brows: Mesh[]; eyes: Group[]; pupils: Mesh[]; lids: Mesh[]; lip: Mesh; corners: Mesh[]; gap: Mesh; teeth: Mesh; tears: Mesh } | null = null;
  readonly arms: Arm[] = [];
  private readonly legs: { thigh: Group; shin: Group; side: number }[] = [];
  readonly look: Look;
  readonly speaks: string;
  private readonly seed: number;
  private readonly stance = new Tween(...STANCES.stand);
  private readonly mask = new Tween(...MASKS.calm);
  private gaze: { yaw: number; pitch: number } | Aim = { yaw: 0, pitch: 0 };
  private readonly gazing = new Tween(1);
  private readonly was = { yaw: 0, pitch: 0 };
  private readonly is = { yaw: 0, pitch: 0 };
  private readonly glance = new Tween(0, 0);
  private readonly small: { kind: Gesture; t: number; dur: number }[] = [];
  mood = '';
  /** Metres a second, which moves the legs. */
  going = 0;
  private stride = 0;
  private swing = 0;
  private mouth = 0;
  private busy = 0;

  constructor(readonly name: string, private readonly surface: SurfaceMaterial) {
    const k = (this.look = LOOKS[name] ?? LOOKS.You!);
    this.speaks = AS[name] ?? name;
    this.root.add(this.rig);
    this.seed = name.length * 1.7 + name.charCodeAt(0);
    const cloth: Finish = { color: k.body, rough: 0.75 }, dark: Finish = { color: k.suit ? 0x15131c : 0x1b1824, rough: 0.8 }, skin: Finish = { color: k.skin, rough: 0.7 };
    const trim: Finish = { color: k.visor, glow: k.suit ? 0 : 0.6, rough: 0.5 }, hair: Finish = { color: k.tint, rough: 0.6 }, shoe: Finish = { color: k.suit ? 0x0c0b11 : 0x2c2834, rough: 0.6 };
    const w = k.width ?? 1, up = k.hunch ?? 0;
    const wear = (name: string, on: Object3D, make: (b: Builder) => void) => { const b = new Builder(true); make(b); const m = this.mesh(b), g = this.worn.get(name) ?? new Group(); g.add(m); this.worn.set(name, g); if (!g.parent) on.add(g); };

    const body = new Builder(true);
    block(body, [0.36 * w, 0.22], [0.31 * w, 0.2], 0.2, k.suit ? dark : cloth, 0, 0, 0);
    block(body, [0.47 * w, 0.27 * w], [0.35 * w, 0.21 * w], 0.42, cloth, 0, 0.16, 0);
    block(body, [0.2, 0.17], [0.44 * w, 0.24], 0.07, cloth, 0, 0.58, 0);
    block(body, [0.11, 0.12], [0.13, 0.13], 0.13, skin, 0, 0.62, 0);
    if (k.suit) {
      const [shirt, tie, lapel, glow] = k.dress!;
      block(body, [0.17, 0.02], [0.05, 0.02], 0.36, { color: shirt, rough: 0.7 }, 0, 0.24, 0.125 * w);
      block(body, [0.05, 0.02], [0.065, 0.02], 0.3, { color: tie, glow, rough: 0.6 }, 0, 0.27, 0.137 * w);
      for (const s of [-1, 1]) block(body, [0.09, 0.025], [0.03, 0.02], 0.36, { color: lapel, rough: 0.6 }, s * 0.115, 0.23, 0.128 * w, at(0, 0, 0, 0, 0, s * -0.06));
    } else {
      // Race suit: collar, belt, a stripe down each side and a number panel.
      block(body, [0.18, 0.18], [0.2, 0.19], 0.045, dark, 0, 0.625, 0);
      block(body, [0.37 * w, 0.23 * w], [0.37 * w, 0.23 * w], 0.05, dark, 0, 0.14, 0);
      if (!k.plain) block(body, [0.15, 0.02], [0.12, 0.02], 0.11, { color: 0xeceaf6, rough: 0.6 }, 0.0, 0.39, 0.128 * w);
      if (!k.plain) for (const s of [-1, 1]) block(body, [0.035, 0.02], [0.03, 0.02], 0.36, trim, s * 0.16 * w, 0.2, 0.122 * w);
    }
    if (k.wear === 'folds') { for (const y of [0.24, 0.36, 0.48]) block(body, [0.34, 0.006], [0.34, 0.006], 0.008, { color: 0x9a97ae, rough: 0.9 }, 0, y, 0.128); block(body, [0.006, 0.006], [0.006, 0.006], 0.36, { color: 0x9a97ae, rough: 0.9 }, 0.075, 0.2, 0.128); }
    if (k.wear === 'dirt' || k.wear === 'wreck') for (const [x, y, z, a] of [[-0.12, 0.3, 0.127, 0.11], [0.09, 0.47, 0.134, 0.09], [0.14, 0.22, 0.118, 0.08], [-0.04, 0.2, 0.116, 0.07], ...(k.wear === 'wreck' ? [[0.02, 0.33, 0.13, 0.13], [-0.14, 0.45, 0.134, 0.1], [0.17, 0.36, 0.125, 0.07]] as const : [])] as const) block(body, [a, 0.012], [a * 0.6, 0.012], a * 0.7, { color: 0x4b4350, rough: 1 }, x, y, z);
    if (k.wear === 'wreck') { block(body, [0.13, 0.012], [0.13, 0.012], 0.035, { color: 0x8b879c, rough: 0.6 }, 0.1, 0.28, 0.131, at(0, 0, 0, 0, 0, 0.25)); block(body, [0.03, 0.012], [0.03, 0.012], 0.16, { color: 0x15131c, rough: 1 }, -0.17, 0.2, 0.122); }
    if (k.vest) { for (const z of [-1, 1]) block(body, [0.44, 0.02], [0.36, 0.02], 0.38, { color: k.vest, glow: 0.9, rough: 0.7 }, 0, 0.18, z * 0.132); block(body, [0.41, 0.29], [0.4, 0.285], 0.04, { color: 0xf2f0ff, glow: 0.7 }, 0, 0.3, 0); }
    if (k.belt) { block(body, [0.4, 0.27], [0.4, 0.27], 0.06, { color: 0x6b4426, rough: 0.8 }, 0, 0.1, 0); for (const x of [-0.15, 0.13]) block(body, [0.09, 0.06], [0.08, 0.06], 0.13, { color: 0x8a5a32, rough: 0.8 }, x, 0.0, 0.15); block(body, [0.02, 0.02], [0.02, 0.02], 0.2, { color: 0x9a97ae, metal: 0.6, rough: 0.4 }, 0.2, -0.08, 0.05); }
    // The scar runs from the ear to the collar, on the left.
    if (k.scar) for (const [y, a] of [[0.63, 0.06], [0.675, 0.045], [0.72, 0.035]] as const) block(body, [0.012, a], [0.012, a], 0.05, { color: 0xc4473a, rough: 0.9 }, 0.062, y, 0.02);
    if (k.coat !== undefined) {
      const coat: Finish = { color: k.coat, rough: 0.85 };
      wear('coat', this.torso, (b) => {
        for (const s of [-1, 1]) block(b, [0.15 * w, 0.3], [0.17 * w, 0.32], 0.62, coat, s * 0.18 * w, -0.02, -0.02);
        block(b, [0.4 * w, 0.07], [0.46 * w, 0.09], 0.64, coat, 0, -0.02, -0.15);
        block(b, [0.36, 0.09], [0.4, 0.1], 0.13, coat, 0, 0.58, -0.08);
      });
      // The skirt of the coat, gone when somebody sits so it does not cut through the seat.
      wear('skirt', this.torso, (b) => { for (const s of [-1, 1]) block(b, [0.17 * w, 0.32], [0.2 * w, 0.35], 0.52, coat, s * 0.18 * w, -0.54, -0.02); block(b, [0.46 * w, 0.09], [0.5 * w, 0.1], 0.54, coat, 0, -0.54, -0.16); });
    }
    this.torso.add(this.mesh(body));

    const head = new Builder(true);
    if (k.hair === 'helmet') {
      const shell: Finish = { color: k.body, rough: 0.25, metal: 0.1 };
      block(head, [0.27, 0.31], [0.23, 0.27], 0.17, shell, 0, -0.02, 0.0);
      block(head, [0.2, 0.22], [0.275, 0.315], 0.14, shell, 0, 0.15, -0.005);
      block(head, [0.03, 0.3], [0.03, 0.33], 0.02, { color: k.visor, glow: 0.7 }, 0, 0.275, -0.01);
      block(head, [0.17, 0.05], [0.12, 0.05], 0.06, dark, 0, -0.01, 0.145);
      block(head, [0.24, 0.03], [0.23, 0.03], 0.1, { color: 0x0a090e, rough: 1 }, 0, 0.1, 0.14);
      wear('visor', this.head, (b) => block(b, [0.25, 0.05], [0.24, 0.05], 0.1, { color: k.visor, glow: k.body === 0xd07a12 ? 0.22 : 0.6, rough: 0.55 }, 0, 0.1, 0.145));
      wear('visorUp', this.head, (b) => block(b, [0.24, 0.05], [0.25, 0.05], 0.1, { color: k.visor, glow: 0.7, rough: 0.2 }, 0, 0.215, 0.1, at(0, 0, 0, 0, -0.35)));
      // A chin strap, hanging loose or done up.
      wear('loose', this.head, (b) => { block(b, [0.018, 0.012], [0.018, 0.012], 0.15, { color: 0xb01030, rough: 0.8 }, 0.1, -0.17, 0.1); block(b, [0.03, 0.016], [0.03, 0.016], 0.025, { color: 0xd8d4e6, metal: 0.7, rough: 0.3 }, 0.1, -0.195, 0.1); });
      wear('strap', this.head, (b) => { for (const s of [-1, 1]) block(b, [0.018, 0.02], [0.018, 0.02], 0.09, { color: 0xb01030, rough: 0.8 }, s * 0.075, -0.075, 0.08, at(0, 0, 0, 0, 0, s * 0.35)); });
    } else {
      block(head, [0.19, 0.21], [0.12, 0.16], 0.1, skin, 0, -0.01, 0.01);
      block(head, [0.195, 0.215], [0.195, 0.215], 0.12, skin, 0, 0.09, 0.005);
      block(head, [0.15, 0.17], [0.195, 0.215], 0.06, skin, 0, 0.21, 0);
      block(head, [0.022, 0.02], [0.04, 0.045], 0.06, skin, 0, 0.09, 0.122);
      for (const s of [-1, 1]) block(head, [0.02, 0.05], [0.018, 0.035], 0.06, skin, s * 0.105, 0.09, -0.005);
      const put = (top: [number, number], bottom: [number, number], h: number, x: number, y: number, z: number) => block(head, top, bottom, h, hair, x, y, z);
      if (k.hair === 'quiff') { put([0.2, 0.21], [0.22, 0.245], 0.055, 0, 0.205, 0.0); put([0.21, 0.05], [0.18, 0.05], 0.16, 0, 0.07, -0.105); }
      if (k.hair === 'tail') { put([0.17, 0.2], [0.225, 0.25], 0.09, 0, 0.198, 0.002); put([0.1, 0.03], [0.13, 0.03], 0.03, 0.03, 0.195, 0.113); put([0.215, 0.08], [0.17, 0.06], 0.17, 0, 0.05, -0.095); put([0.09, 0.09], [0.05, 0.05], 0.09, 0, 0.17, -0.17); put([0.08, 0.07], [0.03, 0.03], 0.3, 0, -0.1, -0.19); }
      if (k.hair === 'crest') { put([0.05, 0.2], [0.075, 0.24], 0.09, 0, 0.255, -0.02); put([0.055, 0.05], [0.04, 0.04], 0.14, 0, 0.12, -0.12); }
      if (k.hair === 'crop') { put([0.18, 0.21], [0.225, 0.25], 0.075, 0, 0.205, 0.002); put([0.21, 0.05], [0.19, 0.05], 0.13, 0, 0.09, -0.1); }
      if (k.hair === 'bob') { put([0.16, 0.18], [0.235, 0.25], 0.08, 0, 0.205, -0.01); put([0.22, 0.09], [0.24, 0.1], 0.2, 0, 0.0, -0.085); for (const s of [-1, 1]) put([0.035, 0.17], [0.04, 0.15], 0.21, s * 0.115, -0.005, -0.02); put([0.2, 0.03], [0.21, 0.03], 0.03, 0, 0.2, 0.11); }
      if (k.hair === 'long') { put([0.16, 0.19], [0.23, 0.255], 0.09, 0, 0.2, 0.0); put([0.22, 0.09], [0.26, 0.07], 0.36, 0, -0.16, -0.095); put([0.04, 0.15], [0.03, 0.07], 0.24, 0.115, -0.05, 0); put([0.03, 0.02], [0.02, 0.01], 0.09, -0.05, 0.14, 0.12); }
      if (k.hair === 'short') { put([0.15, 0.2], [0.235, 0.255], 0.085, 0, 0.202, 0); put([0.07, 0.05], [0.1, 0.035], 0.045, -0.055, 0.19, 0.11); put([0.22, 0.07], [0.2, 0.05], 0.17, 0, 0.05, -0.1); put([0.04, 0.12], [0.03, 0.05], 0.12, 0.112, 0.08, 0); put([0.04, 0.13], [0.03, 0.09], 0.19, -0.112, 0.01, -0.01); put([0.04, 0.05], [0.05, 0.06], 0.035, 0.05, 0.27, -0.05); }
      if (k.hair === 'slick') { put([0.17, 0.21], [0.215, 0.24], 0.065, 0, 0.212, -0.004); put([0.205, 0.07], [0.17, 0.05], 0.15, 0, 0.075, -0.105); }
      if (k.hair === 'bald') { put([0.21, 0.05], [0.2, 0.05], 0.09, 0, 0.09, -0.1); for (const s of [-1, 1]) put([0.02, 0.08], [0.02, 0.06], 0.07, s * 0.105, 0.12, -0.04); }
      if (k.beard) { block(head, [0.2, 0.2], [0.11, 0.17], 0.045, hair, 0, -0.03, 0.02); for (const s of [-1, 1]) block(head, [0.02, 0.09], [0.02, 0.12], 0.12, hair, s * 0.097, 0.01, 0.03); block(head, [0.1, 0.02], [0.12, 0.02], 0.018, hair, 0, 0.082, 0.113); }
      if (k.hair === 'quiff') { wear('quiff', this.head, (b) => block(b, [0.17, 0.2], [0.2, 0.2], 0.08, hair, 0.015, 0.255, 0.035)); wear('flop', this.head, (b) => { block(b, [0.18, 0.2], [0.2, 0.21], 0.035, hair, 0.01, 0.255, 0.02); block(b, [0.05, 0.03], [0.03, 0.02], 0.12, hair, -0.07, 0.14, 0.125, at(0, 0, 0, 0, 0, 0.15)); }); }
      if (k.old) for (const s of [-1, 1]) block(head, [0.05, 0.006], [0.05, 0.006], 0.006, { color: 0x8a5a48, rough: 1 }, s * 0.05, 0.112, 0.115);
      if (k.glasses !== undefined) wear('glasses', this.head, (b) => {
        const f: Finish = { color: k.glasses!, glow: k.glasses === 0x19f0f0 ? 1.1 : 0, rough: 0.15 };
        for (const s of [-1, 1]) { for (const y of [0.119, 0.164]) block(b, [0.076, 0.008], [0.076, 0.008], 0.007, f, s * 0.047, y, 0.128); for (const e of [-1, 1]) block(b, [0.007, 0.008], [0.007, 0.008], 0.05, f, s * 0.047 + e * 0.038, 0.12, 0.128); block(b, [0.006, 0.12], [0.006, 0.12], 0.008, shoe, s * 0.1, 0.152, 0.065); }
        block(b, [0.024, 0.008], [0.024, 0.008], 0.008, f, 0, 0.148, 0.13);
      });
      if (k.headset) wear('headset', this.head, (b) => { if (!k.suit || k.body === 0x4d5a74) { block(b, [0.24, 0.03], [0.24, 0.03], 0.018, dark, 0, 0.283, -0.02); block(b, [0.03, 0.06], [0.03, 0.06], 0.075, dark, 0.118, 0.085, -0.005); block(b, [0.012, 0.14], [0.012, 0.14], 0.012, dark, 0.112, 0.07, 0.06); } else { block(b, [0.02, 0.03], [0.02, 0.03], 0.035, { color: 0xf5f2ff, glow: 0.3 }, 0.116, 0.1, 0.0); block(b, [0.006, 0.006], [0.006, 0.006], 0.16, { color: 0xf5f2ff }, 0.112, -0.05, -0.03); } });
      if (k.hood) {
        const c: Finish = { color: k.coat ?? 0x4a4658, rough: 0.9 };
        wear('hood', this.head, (b) => { block(b, [0.2, 0.27], [0.28, 0.3], 0.31, c, 0, -0.01, -0.05); for (const s of [-1, 1]) block(b, [0.04, 0.1], [0.05, 0.12], 0.3, c, s * 0.125, -0.03, 0.1); block(b, [0.24, 0.12], [0.27, 0.1], 0.06, c, 0, 0.24, 0.11); block(b, [0.19, 0.02], [0.19, 0.02], 0.13, { color: 0x07060a, rough: 1 }, 0, 0.13, 0.135); });
        wear('hoodDown', this.torso, (b) => block(b, [0.22, 0.13], [0.3, 0.16], 0.1, c, 0, 0.58, -0.15));
      }
      const glass = new Builder(true), pupil = new Builder(true), eyes: Group[] = [], pupils: Mesh[] = [], lids: Mesh[] = [], brows: Mesh[] = [];
      block(glass, [0.038, 0.01], [0.038, 0.01], 0.026, { color: 0xf4f0ff, rough: 0.4 }, 0, -0.013, 0);
      block(pupil, [0.017, 0.008], [0.017, 0.008], 0.02, { color: 0x0c0b11, rough: 0.4 }, 0, -0.01, 0);
      for (const s of [-1, 1]) {
        const eye = new Group(), white = this.mesh(glass), p = this.mesh(pupil), lid = new Builder(true), brow = new Builder(true);
        // Closes from above and below, so a shut eye is a line.
        block(lid, [0.042, 0.004], [0.042, 0.004], 0.006, { color: 0x2a1a18, rough: 0.9 }, 0, -0.003, 0.006);
        const l = this.mesh(lid);
        p.position.z = 0.0035;
        eye.add(white, p, l);
        eye.position.set(s * 0.047, 0.143, 0.111);
        block(brow, [0.058, 0.02], [0.058, 0.02], 0.014, { color: k.hair === 'quiff' ? 0x4a3020 : k.hair === 'short' || k.hair === 'long' ? 0xa8a2b4 : k.hair === 'bald' ? 0xc8c4d0 : k.tint, rough: 0.8 }, 0, -0.007, 0);
        const br = this.mesh(brow);
        br.position.set(s * 0.049, 0.184, 0.113);
        this.head.add(eye, br);
        eyes.push(eye); pupils.push(p); lids.push(l); brows.push(br);
      }
      const lipF: Finish = { color: 0x6a2c2e, rough: 0.8 }, part = (f: Finish, w: number, h: number, d = 0.012) => { const b = new Builder(true); b.box(w, h, d, f); return this.mesh(b); }, z = k.beard ? 0.121 : 0.116;
      const lip = part(lipF, 0.05, 0.008), corners = [part(lipF, 0.02, 0.008), part(lipF, 0.02, 0.008)], gap = part({ color: 0x3a1216, rough: 0.9 }, 0.056, 0.034, 0.008), teeth = part({ color: 0xf5f2ea, rough: 0.5 }, 0.05, 0.01, 0.011), tearsB = new Builder(true);
      for (const s of [-1, 1]) block(tearsB, [0.01, 0.006], [0.014, 0.006], 0.045, { color: 0xbfe4ff, glow: 0.5, rough: 0.1 }, s * 0.05, 0.078, 0.117);
      const tears = this.mesh(tearsB);
      for (const m of [lip, ...corners, gap, teeth]) { m.position.set(0, 0.052, z); this.head.add(m); }
      tears.visible = false;
      this.head.add(tears);
      this.face = { brows, eyes, pupils, lids, lip, corners, gap, teeth, tears };
    }
    this.head.add(this.mesh(head));
    this.head.position.y = 0.75 - up * 0.4;
    this.head.rotation.order = 'YXZ';
    this.torso.add(this.head);
    this.torso.position.y = 0.92;

    for (const side of [-1, 1]) {
      const upper = new Group(), fore = new Group(), hand = new Group(), fingers = new Group(), index = new Group(), thumb = new Group(), a = new Builder(true), f = new Builder(true), palm = new Builder(true), fi = new Builder(true), ix = new Builder(true), th = new Builder(true);
      const sleeve = k.coat !== undefined && !k.suit ? { color: k.coat, rough: 0.85 } : cloth, skinned: Finish = k.hair !== 'helmet' ? skin : { color: k.body === 0xd07a12 ? 0xc86a10 : 0x19a0a8, rough: 0.8 };
      block(a, [0.13 * w, 0.14 * w], [0.095 * w, 0.1 * w], 0.31, sleeve, 0, -0.29, 0);
      if (!k.suit && k.coat === undefined) block(a, [0.012, 0.05], [0.012, 0.04], 0.25, trim, side * 0.058 * w, -0.25, 0);
      block(f, [0.095 * w, 0.1 * w], [0.07 * w, 0.075 * w], 0.25, sleeve, 0, -0.25, 0);
      block(palm, [0.05, 0.062], [0.056, 0.07], 0.075, skinned, 0, -0.075, 0);
      const gw = w > 1.1 ? 1.35 : 1;
      block(fi, [0.03 * gw, 0.05 * gw], [0.026 * gw, 0.044 * gw], 0.075, skinned, 0, -0.075, 0); block(ix, [0.022 * gw, 0.017 * gw], [0.018 * gw, 0.015 * gw], 0.08, skinned, 0, -0.08, 0); block(th, [0.022 * gw, 0.022 * gw], [0.018 * gw, 0.018 * gw], 0.055, skinned, 0, -0.055, 0);
      upper.add(this.mesh(a), fore);
      fore.add(this.mesh(f), hand);
      hand.add(this.mesh(palm), fingers, index, thumb);
      fingers.add(this.mesh(fi)); index.add(this.mesh(ix)); thumb.add(this.mesh(th));
      hand.position.y = -0.25;
      fingers.position.set(0, -0.07, -0.012); index.position.set(0, -0.07, 0.026); thumb.position.set(-side * 0.022, -0.03, 0.036); thumb.rotation.set(-0.55, 0, 0);
      fore.position.y = -UPPER;
      upper.position.set(side * 0.265 * w, 0.55 + up, 0);
      this.torso.add(upper);
      this.arms.push({ upper, fore, hand, fingers, index, thumb, side, from: new Vector3(), now: new Vector3(), goal: {}, way: new Tween(1), curl: new Tween(0.45), point: new Tween(0.35) });

      const thigh = new Group(), shin = new Group(), tb = new Builder(true), sh = new Builder(true), leg = k.suit ? dark : cloth;
      block(tb, [0.165 * w, 0.18 * w], [0.12 * w, 0.13 * w], 0.45, leg, 0, -0.43, 0);
      block(sh, [0.12 * w, 0.13 * w], [0.095 * w, 0.1 * w], 0.42, leg, 0, -0.42, 0);
      if (!k.suit) block(tb, [0.012, 0.05], [0.012, 0.04], 0.36, trim, side * 0.074 * w, -0.4, 0);
      if (k.wear === 'wreck') block(sh, [0.126 * w, 0.02], [0.115 * w, 0.02], 0.12, { color: 0x4b4350, rough: 1 }, 0, -0.16, 0.06 * w);
      thigh.add(this.mesh(tb), shin);
      shin.add(this.mesh(sh));
      const foot = side < 0 ? 'shoeR' : 'shoeL', bare = side < 0 ? 'bareR' : 'bareL';
      wear(foot, shin, (b) => { block(b, [0.1, 0.14], [0.115, 0.27], 0.1, shoe, 0, -0.5, 0.05); if (!k.suit) block(b, [0.105, 0.12], [0.1, 0.13], 0.12, shoe, 0, -0.42, 0); });
      wear(bare, shin, (b) => { block(b, [0.075, 0.1], [0.095, 0.23], 0.075, k.suit ? { color: 0x2a2636, rough: 0.95 } : skin, 0, -0.5, 0.045); });
      shin.position.y = -0.42;
      thigh.position.set(side * 0.095 * w, 0.92, 0);
      thigh.rotation.order = 'YXZ';
      this.rig.add(thigh);
      this.legs.push({ thigh, shin, side });
    }
    this.rig.add(this.torso);
    this.root.scale.setScalar(k.height ?? 1);
    this.reset();
  }

  private mesh(b: Builder): Mesh {
    const m = new Mesh(b.build(), this.surface);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /** Back to standing with nothing to do, for a new take. */
  reset(): void {
    this.stance.set(0, [...STANCES.stand]); this.mask.set(0, [...MASKS.calm]); this.glance.set(0, [0, 0]);
    this.gaze = { yaw: 0, pitch: 0 }; this.gazing.set(0, [1]); Object.assign(this.was, this.gaze); Object.assign(this.is, this.gaze);
    this.small.length = 0; this.mood = ''; this.going = this.stride = this.swing = this.mouth = this.busy = 0;
    for (const a of this.arms) { a.goal = { body: this.spot('rest', a.side) }; a.way.set(0, [1]); a.from.copy(a.goal.body!); a.now.copy(a.goal.body!); a.curl.set(0, [CURL.loose[0]]); a.point.set(0, [CURL.loose[1]]); }
    const off = new Set(['bareR', 'bareL', 'visorUp', 'loose', 'flop', ...(this.look.off ?? [])]);
    this.worn.forEach((o, name) => { o.visible = !off.has(name); });
    if (this.worn.has('hoodDown')) this.worn.get('hoodDown')!.visible = off.has('hood');
    if (this.face) this.face.tears.visible = false;
  }

  private spot(place: Hand, side: number): Vector3 { const [out, up, front] = REACH[place], w = this.look.width ?? 1; return new Vector3(side * (out > 0.2 ? out * w : out), up + (this.look.hunch ?? 0), front * (1 + (w - 1) * 0.5)); }

  pose(t: number, p: Pose, dur: number): void { this.stance.set(t, [...STANCES[p]], dur); }
  feel(t: number, f: Face, dur: number): void { this.mask.set(t, [...MASKS[f]], dur); if (this.face) this.face.tears.visible = f === 'cry'; }
  gesture(t: number, kind: Gesture, dur: number | null): void { this.small.push({ kind, t, dur: dur ?? GESTURES[kind] }); }
  /** Yaw and pitch in degrees, positive to the left and down, or a point to follow. */
  watch(t: number, where: [number, number] | Aim, dur: number): void { Object.assign(this.was, this.is); this.gaze = typeof where === 'function' ? where : { yaw: (where[0] * Math.PI) / 180, pitch: (where[1] * Math.PI) / 180 }; this.gazing.set(t, [0]); this.gazing.set(t, [1], dur); }
  /** The eyes alone: to the person's left, and down, from -1 to 1. */
  peek(t: number, left: number, down: number, dur: number): void { this.glance.set(t, [left, down], dur); }
  /** Sends a hand somewhere: a named place, metres from the bottom of the back, or a point in the world. Right is -1. */
  reach(t: number, side: number, to: Hand | [number, number, number] | Aim, dur: number): void {
    const a = this.arms[side < 0 ? 0 : 1]!;
    a.from.copy(a.now);
    a.goal = typeof to === 'function' ? { world: to } : { body: typeof to === 'string' ? this.spot(to, side) : new Vector3(side * to[0], to[1], to[2]) };
    a.way.set(t, [0]);
    a.way.set(t, [1], dur);
  }
  grip(t: number, side: number, g: Grip, dur = 0.2): void { const a = this.arms[side < 0 ? 0 : 1]!, [f, i] = CURL[g]; a.curl.set(t, [f], dur); a.point.set(t, [i], dur); }
  wear(name: string, on: boolean): boolean {
    const o = this.worn.get(name);
    if (!o) return false;
    o.visible = on;
    const other = ({ hood: 'hoodDown', shoeR: 'bareR', shoeL: 'bareL', visor: 'visorUp', strap: 'loose', quiff: 'flop' } as Record<string, string>)[name];
    if (other && this.worn.has(other)) this.worn.get(other)!.visible = !on;
    return true;
  }
  get lowered(): number { return DROP(this.stance.goal); }
  /** The middle of the face, in the world. */
  headAt(out: Vector3): Vector3 { return this.head.localToWorld(out.set(0, 0.13, 0.06)); }
  handAt(side: number, out: Vector3): Vector3 { return this.arms[side < 0 ? 0 : 1]!.hand.localToWorld(out.set(0, -0.08, -0.02)); }

  /** `voice` is how much sound comes out of the mouth, 0 to 1. */
  update(t: number, dt: number, voice: number): void {
    const k = this.look, s = t + this.seed, still = this.mood === 'still' ? 0 : 1, life = (k.life ?? 1) * still, keen = (k.talk ?? 1) * still;
    this.mouth += (voice - this.mouth) * Math.min(1, dt * 22);
    this.busy += ((voice > 0 ? 1 : 0) - this.busy) * Math.min(1, dt * 3);
    const talk = this.busy * keen, beat = Math.sin(s * 2.3) * Math.sin(s * 0.9 + 1);
    const [drop, thL, shL, thR, shR, apart, bend, side, tip] = this.stance.value(t) as [number, number, number, number, number, number, number, number, number];
    // Everything a small movement adds, on top of the pose.
    let nod = 0, shake = 0, tilt = 0, lift = 0, chest = 0, lean = 0, twist = 0, sink = 0, wink = 1, lids = 1, open = 0, press = 0, side2 = 0, step = 0, tapped = 0;
    const wrist: [number, number, number][] = [[0, 0, 0], [0, 0, 0]];
    for (const g of this.small) {
      const p = (t - g.t) / g.dur;
      if (p < 0 || p > 1) continue;
      const hump = Math.sin(p * Math.PI), wave = (times: number) => Math.sin(p * Math.PI * 2 * times);
      switch (g.kind) {
        case 'nod': nod += hump * 0.2; break;
        case 'nods': nod += Math.abs(wave(1)) * 0.17; break;
        case 'bigNod': nod += hump * 0.34; lean += hump * 0.06; break;
        case 'shake': shake += wave(2) * 0.24 * hump; break;
        case 'tinyShake': shake += wave(1.5) * 0.1; break;
        case 'shrug': lift += hump * 0.055; tilt += hump * 0.08; for (const w of wrist) { w[0] += hump * 0.1; w[1] += hump * 0.17; w[2] += hump * 0.1; } break;
        case 'sigh': lift += Math.sin(Math.min(1, p * 2.4) * Math.PI) * 0.025; sink += smooth((p - 0.35) * 3) * hump * 0.02; lids *= 1 - hump * 0.35; nod += smooth((p - 0.3) * 2) * hump * 0.1; break;
        case 'breath': lift += hump * 0.026; chest += hump * 0.05; nod -= hump * 0.05; break;
        case 'wink': wink = Math.min(wink, 1 - Math.min(1, hump * 2.2)); tilt += hump * 0.09; press += hump * 0.6; break;
        case 'blink': case 'slowBlink': lids *= 1 - Math.min(1, hump * 1.8); break;
        case 'flinch': case 'recoil': lean -= hump * (g.kind === 'recoil' ? 0.24 : 0.12); lift += hump * 0.04; lids *= 1 - hump * 0.9; shake += hump * 0.12; break;
        case 'laugh': lift += Math.abs(wave(3)) * 0.018 * hump; nod -= hump * 0.1; open += hump * 0.4; break;
        case 'snort': nod += hump * 0.1; lift += hump * 0.02; press += hump * 0.4; break;
        case 'sob': lift += Math.abs(wave(4)) * 0.024 * hump; nod += hump * 0.12; break;
        case 'tremble': for (const w of wrist) { w[0] += Math.sin(t * 47) * 0.004; w[1] += Math.sin(t * 53) * 0.005; } break;
        case 'jolt': step -= hump * 0.05; lean -= hump * 0.1; nod += hump * 0.1; break;
        case 'tilt': tilt += hump * 0.2; break;
        case 'bounce': sink -= Math.abs(wave(1.5)) * 0.03; break;
        case 'tap': case 'kick': tapped = g.kind === 'kick' ? hump * 0.45 : Math.max(0, wave(4)) * 0.16; break;
        case 'sway': side2 += wave(1) * 0.05; break;
        case 'twoTaps': wrist[0]![1] -= Math.max(0, wave(2)) * 0.05; wrist[0]![2] += Math.max(0, wave(2)) * 0.03; break;
        case 'pat': wrist[0]![1] += Math.abs(wave(1)) * 0.07; break;
        case 'lips': open += Math.abs(wave(3)) * 0.18; break;
        case 'chew': open += Math.max(0, wave(3)) * 0.2; break;
        case 'swallow': nod += hump * 0.07; press += hump * 0.4; break;
        case 'stumble': step -= hump * 0.16; lean -= hump * 0.14; side2 += hump * 0.05; break;
        case 'stagger': step += hump * 0.2; lean += hump * 0.22; side2 += wave(1) * 0.08; break;
        case 'kneesBend': sink += hump * 0.17; break;
        case 'scrub': wrist[1]![0] += wave(3) * 0.09; wrist[1]![1] += Math.cos(p * 19) * 0.03; break;
        case 'wave': wrist[0]![0] += wave(3) * 0.09; break;
        case 'wipe': for (const [i, w] of wrist.entries()) { w[0] += wave(3) * 0.025 * (i ? 1 : -1); w[2] += Math.cos(p * 19) * 0.02; } break;
        case 'stir': wrist[0]![0] += Math.cos(p * 19) * 0.02; wrist[0]![2] += Math.sin(p * 19) * 0.02; break;
        case 'wind': wrist[0]![1] += Math.cos(p * 19) * 0.05; wrist[0]![2] += Math.sin(p * 19) * 0.05; break;
        case 'count': wrist[0]![1] += Math.abs(wave(1.5)) * 0.04; break;
        case 'pull': lean += hump * 0.05; twist += hump * 0.15; break;
        case 'lookAround': shake += wave(1) * 0.55; break;
        case 'faceDown': nod += hump * 0.4; break;
      }
    }
    if (this.mood === 'tremble') for (const w of wrist) { w[0] += Math.sin(t * 47) * 0.0035; w[1] += Math.sin(t * 53) * 0.0045; }
    if (this.mood === 'cold') { lift += 0.03 + Math.sin(t * 40) * 0.003; }
    if (this.mood === 'sob') { lift += Math.max(0, Math.sin(t * 5.2)) * 0.022 * (0.6 + 0.4 * Math.sin(t * 1.3)); nod += 0.06; }
    if (this.mood === 'heavy') { lift += Math.sin(t * 5) * 0.014; chest += Math.sin(t * 5) * 0.03; }

    // Legs follow the ground covered.
    this.stride += (Math.min(1, this.going / 1.2) - this.stride) * Math.min(1, dt * 7);
    this.swing += dt * (this.going * 4.6 + (this.stride > 0.05 ? 1 : 0));
    const st = Math.sin(this.swing) * this.stride, flatOut = Math.min(1, Math.abs(tip) / 1.57);
    this.rig.position.set(0, -(drop + sink) * (1 - flatOut) + 0.13 * flatOut, step);
    this.rig.rotation.x = tip;
    this.torso.position.y = 0.92 + Math.sin(s * 1.6) * 0.003 * still + Math.abs(st) * 0.02;
    this.torso.rotation.set(bend + lean + chest * -0.3 + Math.sin(s * 1.6) * 0.008 * still + this.stride * 0.04, twist + Math.sin(s * 0.5) * 0.03 * life + st * 0.06, side + side2 + Math.sin(s * 0.37) * 0.011 * life);
    this.root.updateWorldMatrix(true, false);
    this.torso.updateWorldMatrix(true, false);

    // The head turns to what it is looking at, and the eyes get there first.
    let yaw = 0, pitch = 0;
    if (typeof this.gaze === 'function') {
      if (this.gaze(v)) {
        this.torso.worldToLocal(v).sub(ax.set(0, 0.88, 0.05));
        yaw = Math.atan2(v.x, v.z);
        pitch = -Math.atan2(v.y, Math.hypot(v.x, v.z));
      }
    } else { yaw = this.gaze.yaw; pitch = this.gaze.pitch - this.torso.rotation.x * 0.75 * (1 - flatOut); }
    const g = this.gazing.one(t), lead = Math.min(1, g * 2.2), hy = Math.max(-1.25, Math.min(1.25, yaw)), hp = Math.max(-0.7, Math.min(0.75, pitch));
    this.is.yaw = this.was.yaw + (hy - this.was.yaw) * g;
    this.is.pitch = this.was.pitch + (hp - this.was.pitch) * g;
    const mask = this.mask.value(t) as [number, number, number, number, number, number, number, number], helmet = k.hair === 'helmet';
    this.head.rotation.set(this.is.pitch * (helmet ? 1 : 0.88) + mask[7] + nod + Math.sin(s * 3.1) * 0.04 * talk + Math.sin(s * 0.8) * 0.012 * life, this.is.yaw * (helmet ? 1 : 0.88) + shake + Math.sin(s * 0.7) * 0.03 * life + beat * 0.07 * talk, tilt + Math.sin(s * 1.3) * 0.035 * talk);

    if (this.face) {
      const f = this.face, blink = (s * 0.29) % 1 > 0.97 ? 0.08 : 1, [gx, gy] = this.glance.value(t) as [number, number], px = (hy - this.was.yaw) * (lead - g) * 0.012 + yaw * 0.0048 + gx * 0.0095, py = -(gy * 0.006) - pitch * 0.0024;
      const said = this.mouth * (0.35 + 0.65 * Math.abs(Math.sin(t * 13.1) * Math.sin(t * 5.3 + 0.6))), gape = Math.min(1.25, mask[4] * (this.mouth > 0.2 ? 0.4 : 1) + open + said), z = f.lip.position.z;
      f.eyes.forEach((e, i) => {
        // A wink is the person's left eye.
        const o = Math.max(0.05, mask[2] * lids * blink * (i ? wink : 1));
        e.children[0]!.scale.y = o; f.pupils[i]!.scale.y = Math.min(1, o * 1.15); f.pupils[i]!.visible = o > 0.2; f.lids[i]!.visible = o < 0.32;
        f.pupils[i]!.position.set(Math.max(-0.01, Math.min(0.01, px)), Math.max(-0.006, Math.min(0.006, py)), 0.0035);
        const sd = i ? 1 : -1, down = i && wink < 0.6 ? 0.008 : 0;
        f.brows[i]!.position.y = 0.184 + mask[0] * 0.012 - Math.abs(mask[1]) * 0.002 - down;
        f.brows[i]!.rotation.z = sd * mask[1] * 0.38;
      });
      const half = 0.025 * mask[6] * (1 - this.mouth * 0.12), smile = mask[3] + press * 0.6;
      f.lip.scale.x = f.gap.scale.x = f.teeth.scale.x = mask[6] * (1 - this.mouth * 0.1);
      const low = gape * 0.03;
      f.gap.visible = gape > 0.06;
      f.gap.scale.y = Math.max(0.05, gape);
      f.gap.position.y = 0.055 - low * 0.45;
      f.teeth.visible = f.gap.visible && mask[5] > 0.4 && gape > 0.25;
      f.teeth.position.set(0, 0.055 - 0.004, z + 0.001);
      f.lip.position.y = 0.055 - low;
      f.corners.forEach((c, i) => { const sd = i ? 1 : -1; c.position.set(sd * (half + 0.007), 0.055 + smile * 0.0055 - low * 0.5, z); c.rotation.z = sd * smile * 0.75; });
    }

    for (const [i, a] of this.arms.entries()) {
      const goal = v, w = wrist[i]!, right = a.side < 0;
      if (a.goal.world) { if (a.goal.world(goal)) this.torso.worldToLocal(goal); else goal.copy(a.now); } else {
        goal.copy(a.goal.body!);
        // A hanging arm swings with the walk and talks with its owner.
        if (goal.y < 0.05 && goal.z < 0.13) { goal.z += -st * a.side * 0.2; goal.y += Math.abs(st) * 0.03 + Math.max(0, talk * (right ? 0.2 - beat * 0.35 : 0.5 + beat * 0.5)) * 0.24; goal.z += Math.max(0, talk * (right ? 0.2 - beat * 0.35 : 0.5 + beat * 0.5)) * 0.3; }
        else { goal.y += beat * 0.025 * talk; goal.x += Math.sin(s * 1.7) * 0.02 * talk; }
        goal.x += Math.sin(s * 0.9 + a.side) * 0.004 * life;
        goal.y += lift;
      }
      a.now.lerpVectors(a.from, goal, a.way.one(t)).add(ax.set(w[0] * a.side, w[1], w[2]));
      this.bendArm(a, a.now, lift);
      const c = a.curl.one(t), ix = a.point.one(t);
      a.fingers.rotation.x = c; a.index.rotation.x = ix; a.thumb.rotation.x = -0.55 + Math.min(1, c) * 0.5;
    }
    const legs: [number, number][] = [[thR, shR], [thL, shL]];
    this.legs.forEach(({ thigh, shin, side: sd }, i) => {
      const [th, sh] = legs[i]!, m = st * -sd;
      thigh.rotation.set(th + m * 0.5 - (sd > 0 ? tapped * (tip ? 0 : 1) : 0), sd * apart, sd * 0.03);
      shin.rotation.x = sh + (this.stride > 0.05 ? Math.max(0, Math.cos(this.swing) * -sd) * 0.75 * this.stride : 0);
      if (tip && sd > 0) shin.rotation.x += tapped;
      // Feet stay flat while the knees give.
      if (sink > 0) { thigh.rotation.x -= sink * 3; shin.rotation.x += sink * 6; }
    });
    const skirt = this.worn.get('skirt');
    if (skirt) skirt.visible = this.worn.get('coat')!.visible && drop < 0.12 && !tip;
  }

  /** Two bones to a point: the elbow hangs down and a little out. */
  private bendArm(a: Arm, to: Vector3, lift: number): void {
    const shoulder = a.upper.position;
    shoulder.y = 0.55 + (this.look.hunch ?? 0) + lift;
    n.subVectors(to, shoulder);
    const far = Math.min(UPPER + FORE - 0.004, Math.max(0.1, n.length()));
    n.normalize();
    pole.set(a.side * (0.45 + Math.max(0, n.y) * 0.8), -1, -0.45);
    pole.addScaledVector(n, -pole.dot(n)).normalize();
    const c = (UPPER * UPPER + far * far - FORE * FORE) / (2 * UPPER * far), sn = Math.sqrt(Math.max(0, 1 - c * c));
    elbow.copy(n).multiplyScalar(UPPER * c).addScaledVector(pole, UPPER * sn);
    ax.crossVectors(n, pole).normalize();
    ay.copy(elbow).normalize().negate();
    az.crossVectors(ax, ay);
    a.upper.quaternion.setFromRotationMatrix(basis.makeBasis(ax, ay, az));
    ay.copy(n).multiplyScalar(far).sub(elbow).normalize().negate();
    az.crossVectors(ax, ay);
    q.setFromRotationMatrix(basis.makeBasis(ax, ay, az));
    a.fore.quaternion.copy(qa.copy(a.upper.quaternion).invert().multiply(q));
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
  }
}
