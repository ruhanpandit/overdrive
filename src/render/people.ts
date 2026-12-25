import { BoxGeometry, Group, Matrix4, Mesh, type BufferGeometry, type Object3D } from 'three';
import type { Item, Pose } from '../data/scenes';
import { at, Builder, type Finish, type SurfaceMaterial } from './surface';

type Hair = 'quiff' | 'tail' | 'crest' | 'crop' | 'bob' | 'long' | 'short' | 'slick' | 'helmet' | 'hood';
interface Look {
  body: number; visor: number; skin: number; hair: Hair; tint: number; height?: number; width?: number; suit?: boolean; beard?: boolean; glasses?: number; headset?: boolean; pose?: 'crossed';
  /** A long coat, in this colour. */
  coat?: number;
  /** Shirt, tie and lapels of a suit. */
  dress?: [shirt: number, tie: number, lapel: number, glow: number];
  belt?: boolean; scar?: boolean; vest?: number; badge?: boolean; plain?: boolean;
  /** Creases from the packet, or a season's worth of dirt. */
  wear?: 'folds' | 'dirt';
}
const YOU: Look = { body: 0xcfccdf, visor: 0x19f0f0, skin: 0xb98a68, hair: 'helmet', tint: 0 };
const KESTREL: Look = { body: 0xb01030, visor: 0xffb43c, skin: 0xd9a585, hair: 'crop', tint: 0x7a2c14, height: 1.06, width: 1.2, beard: true, pose: 'crossed' };
const HALO: Look = { body: 0xd07a12, visor: 0xf000f0, skin: 0x8a5a3c, hair: 'helmet', tint: 0, height: 1.02 };
const PRISM: Look = { body: 0x0d6e8c, visor: 0x19f0f0, skin: 0xe0b48f, hair: 'bob', tint: 0x14304a, height: 0.93, glasses: 0x19f0f0 };
const SABLE: Look = { body: 0x8b879c, visor: 0xffffff, skin: 0xb07a58, hair: 'short', tint: 0xd9d6e4 };
const CREW: Look = { body: 0x3c4256, visor: 0x8b879c, skin: 0xa87650, hair: 'hood', tint: 0, coat: 0x54607e, plain: true };
const LOOKS: Record<string, Look> = {
  You: YOU, YouNew: { ...YOU, wear: 'folds' }, YouWorn: { ...YOU, wear: 'dirt' },
  Juno: { body: 0xc8102e, visor: 0xffffff, skin: 0x9a6242, hair: 'quiff', tint: 0xf2eee4, suit: true, headset: true, dress: [0x15131c, 0xf5f2ff, 0xffffff, 0.5] },
  Vega: { body: 0x2c2838, visor: 0x59ff3c, skin: 0xc98f6a, hair: 'tail', tint: 0x1b1420 },
  Onyx: { body: 0x5a1fd0, visor: 0xf000f0, skin: 0x7d4e36, hair: 'crest', tint: 0x8d5cff, height: 1.04, pose: 'crossed' },
  Kestrel: KESTREL, KestrelSnow: { ...KESTREL, body: 0xe9eef8, tint: 0xf4f7ff, skin: 0xe3c4b4 },
  Prism: PRISM, PrismBare: { ...PRISM, glasses: undefined },
  Halo: HALO, HaloSnow: { ...HALO, body: 0xe9eef8 },
  Sable: { ...SABLE, coat: 0x565069, belt: true, scar: true }, SableThen: { ...SABLE, hair: 'long' }, SableSuit: { ...SABLE, belt: true, scar: true, vest: 0xffb43c },
  Rigger: { ...SABLE, hair: 'hood', coat: 0x565069, belt: true, plain: true },
  Vane: { body: 0x15131c, visor: 0xc8102e, skin: 0xe4c4ae, hair: 'slick', tint: 0x9d9aa8, height: 1.05, coat: 0x15131c, suit: true, glasses: 0x0a0a0e, dress: [0xe8e4f0, 0xc8102e, 0x26222f, 0.2] },
  Pell: { body: 0x4d5a74, visor: 0x8b879c, skin: 0xd8a988, hair: 'crop', tint: 0x3a2418, height: 0.97, headset: true, plain: true },
  Grace: { body: 0x2b3350, visor: 0xeceaf6, skin: 0x6b4430, hair: 'bob', tint: 0x17121a, vest: 0xff7a1c, plain: true },
  Morris: { body: 0x26304a, visor: 0xffb43c, skin: 0xc79372, hair: 'slick', tint: 0x5c4634, width: 1.15, badge: true, plain: true },
  Guard: { body: 0x1b1f2e, visor: 0x8b879c, skin: 0xb98a68, hair: 'crop', tint: 0x1b1420, width: 1.1, plain: true },
  Crew: CREW, CrewB: { ...CREW, coat: 0x7a4a34 },
};
/** Whose lines this look speaks. */
const AS: Record<string, string> = { YouNew: 'You', YouWorn: 'You', KestrelSnow: 'Kestrel', PrismBare: 'Prism', HaloSnow: 'Halo', SableThen: 'Sable', SableSuit: 'Sable' };
/** How far the head drops in each pose. */
export const DROP: Partial<Record<Pose, number>> = { sit: 0.42, floor: 0.8, crouch: 0.62, drive: 0.42, lean: 0.12 };

/** A box whose top and bottom differ in size, the basic shape of everybody. Its base sits at `y`. */
function block(b: Builder, top: [number, number], bottom: [number, number], h: number, f: Finish, x: number, y: number, z: number, m?: Matrix4): void {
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

/** Hips down by, thighs, shins, and the bend of the back. */
const LEGS: Partial<Record<Pose, [drop: number, thigh: number, shin: number, bend: number]>> = {
  sit: [0.42, -1.5, 1.5, 0.03], drive: [0.42, -1.35, 1.0, -0.12], perch: [-0.06, -1.05, 0.85, 0.05], floor: [0.8, -2.2, 1.3, -0.08], crouch: [0.52, -1.95, 2.05, 0.4], lean: [0, 0, 0, 0.42], hang: [0, -0.5, 0.9, 0.1], hug: [0.09, -0.42, 0.78, 0.12],
};
type Arm = [ux: number, uy: number, uz: number, fx: number, fy: number];
const ARMS: Partial<Record<Pose, Arm>> = {
  drive: [-0.95, 0, 0.04, -0.55, -0.25], hug: [-1.25, 0, 0.22, -0.55, -0.9], gasp: [-0.75, 0, 0.12, -2.25, -0.55], carry: [-0.3, 0, 0.1, -1.2, -0.25], hang: [-2.5, 0, 0.12, -0.5, 0], lean: [-0.75, 0, 0.12, -0.35, -0.1],
};
/** What the right arm does on its own. */
const RIGHT: Partial<Record<Pose, Arm>> = { point: [-1.45, 0.25, 0.05, -0.08, 0], reach: [-0.95, 0, 0.05, -0.55, 0], ear: [-0.55, 0, 0.55, -2.35, -0.35] };

type Make = (b: Builder) => void;
const paper = (w: number, h: number, color = 0xf5f2ff): Make => (b) => { b.box(w, h, 0.008, { color, rough: 0.85, glow: 0.12 }, at(0, h * 0.35, 0.03, 0, -0.35)); for (let i = 0; i < 4; i++) b.box(w * (0.7 - (i % 2) * 0.2), 0.006, 0.004, { color: 0x3a3550 }, at(0, h * (0.62 - i * 0.16), 0.024, 0, -0.35)); };
const cup: Make = (b) => b.cylinder(0.045, 0.035, 0.11, 7, { color: 0xf2eee4, rough: 0.6 }, at(0, 0.03, 0.03));
const flag: Make = (b) => { b.cylinder(0.012, 0.012, 0.9, 5, { color: 0xd8d4e6 }, at(0, 0.35, 0)); b.box(0.44, 0.32, 0.012, { color: 0xffb43c, glow: 0.5 }, at(-0.23, 0.64, 0)); };
/** Things to hold: in the right hand, in the left, and somewhere on the body. */
const ITEMS_BUILT: Partial<Record<Item, [Make?, Make?, Make?]>> = {
  form: [paper(0.2, 0.27, 0xe9dfc4)], card: [paper(0.17, 0.11)], slip: [paper(0.12, 0.2, 0xe6ecff)], cards: [paper(0.12, 0.09), paper(0.12, 0.09)], letter: [paper(0.19, 0.25)], glasses: [(b) => { for (const s of [-1, 1]) b.box(0.075, 0.045, 0.012, { color: 0x19f0f0, glow: 0.9 }, at(s * 0.045, 0.05, 0)); }],
  gauge: [(b) => { b.cylinder(0.05, 0.05, 0.03, 9, { color: 0xeceaf6, glow: 0.2 }, at(0, 0.09, 0.02, 0, Math.PI / 2)); b.box(0.02, 0.16, 0.02, { color: 0xffb43c }, at(0, 0, 0)); }],
  noodles: [(b) => { b.cylinder(0.075, 0.05, 0.12, 4, { color: 0xeceaf6, rough: 0.7 }, at(0, 0.05, 0.03, 0.78)); b.box(0.09, 0.03, 0.09, { color: 0xffc766 }, at(0, 0.115, 0.03)); }, (b) => { for (const s of [-1, 1]) b.box(0.008, 0.2, 0.008, { color: 0xb0713a }, at(s * 0.012, 0.05, 0.05, 0, 0.7)); }],
  mic: [(b) => { b.cylinder(0.02, 0.016, 0.18, 6, { color: 0x15131c }, at(0, 0.06, -0.02)); b.cylinder(0.035, 0.03, 0.07, 7, { color: 0xf5f2ff, glow: 0.4 }, at(0, 0.18, -0.02)); }],
  flag: [flag], stick: [flag, (b) => b.cylinder(0.018, 0.014, 0.85, 5, { color: 0xa87a4a }, at(0, -0.4, 0.02))],
  apple: [(b) => { b.cylinder(0.035, 0.045, 0.075, 7, { color: 0xc8202e, rough: 0.4 }, at(0, 0.04, 0.02)); }, (b) => b.box(0.015, 0.02, 0.17, { color: 0xd8d4e6, metal: 0.8, rough: 0.3 }, at(0, 0.02, 0.08))],
  box: [(b) => { b.box(0.36, 0.14, 0.24, { color: 0x8fd6a0, rough: 0.8 }); b.box(0.38, 0.05, 0.26, { color: 0x6fc088, rough: 0.8 }, at(0, 0.09, 0)); for (const s of [-1, 0, 1]) { b.box(0.07, 0.05, 0.01, { color: 0x2f7a3c }, at(s * 0.11, -0.01, 0.122)); for (const e of [-1, 1]) b.box(0.016, 0.022, 0.012, { color: 0xf5f2ff }, at(s * 0.11 + e * 0.02, 0.025, 0.124)); } }],
  cup: [cup], tape: [(b) => b.cylinder(0.05, 0.05, 0.035, 9, { color: 0xeceaf6 }, at(0, 0.04, 0.02, 0, 1.4))], pot: [(b) => { b.cylinder(0.06, 0.08, 0.16, 7, { color: 0xa8a4ba, metal: 0.6, rough: 0.3 }, at(0, 0.04, 0.05)); b.box(0.03, 0.03, 0.1, { color: 0xa8a4ba }, at(0, 0.09, 0.14, 0, -0.5)); }, cup],
  sandwich: [(b) => { b.box(0.13, 0.05, 0.11, { color: 0xe8c890 }, at(0, 0.05, 0.03)); b.box(0.135, 0.015, 0.115, { color: 0x6fae48 }, at(0, 0.055, 0.03)); b.box(0.15, 0.035, 0.12, { color: 0xc9cdd8, metal: 0.7, rough: 0.3 }, at(0, 0.015, 0.03)); }],
  soup: [(b) => { b.cylinder(0.09, 0.055, 0.07, 9, { color: 0xeceaf6 }, at(0, 0.03, 0.05)); b.cylinder(0.08, 0.08, 0.01, 9, { color: 0xd06a28, glow: 0.2 }, at(0, 0.064, 0.05)); }, (b) => b.box(0.015, 0.015, 0.16, { color: 0xc9cdd8, metal: 0.7, rough: 0.3 }, at(0, 0.03, 0.08))],
  plate: [(b) => { b.cylinder(0.17, 0.12, 0.025, 12, { color: 0xeceaf6 }); for (let i = 0; i < 6; i++) b.cylinder(0.042, 0.042, 0.022, 8, { color: 0xb0783c, rough: 0.9 }, at(Math.cos(i) * 0.09, 0.025, Math.sin(i) * 0.09)); }],
  clipboard: [(b) => { b.box(0.22, 0.3, 0.015, { color: 0x8a5a32 }, at(0, 0.09, 0.035, 0, -0.6)); b.box(0.19, 0.25, 0.01, { color: 0xf5f2ff, glow: 0.1 }, at(0, 0.085, 0.022, 0, -0.6)); }, (b) => b.box(0.012, 0.13, 0.012, { color: 0x19f0f0 }, at(0, 0.04, 0.02, 0, 0.5))],
  cash: [(b) => { for (let i = 0; i < 3; i++) b.box(0.15, 0.012, 0.075, { color: i % 2 ? 0x7ac08a : 0x5a9c6c, rough: 0.9 }, at(0, 0.03 + i * 0.013, 0.03, i * 0.15)); }],
  camera: [(b) => { b.box(0.16, 0.11, 0.07, { color: 0x1b1824 }, at(0, 0.08, 0.02)); b.cylinder(0.035, 0.04, 0.06, 8, { color: 0x19f0f0, glow: 0.6 }, at(0, 0.08, 0.08, 0, Math.PI / 2)); }],
  moth: [undefined, undefined, (b) => { for (const s of [-1, 1]) b.box(0.035, 0.03, 0.004, { color: 0xf2eee4, glow: 0.3 }, at(0.05 + s * 0.017, 0.17, 0.178, s * 0.5)); }],
  fan: [(b) => { b.cylinder(0.24, 0.24, 0.05, 12, { color: 0xd8d4e6 }, at(0, 0.2, 0, 0, Math.PI / 2)); b.cylinder(0.02, 0.05, 0.3, 6, { color: 0x5b5a6c }, at(0, -0.05, 0)); for (let i = 0; i < 3; i++) b.box(0.4, 0.06, 0.02, { color: 0x3a3550 }, at(0, 0.2, 0.035, 0, 0, i * 1.05)); }],
  hose: [(b) => { b.cylinder(0.025, 0.03, 0.22, 6, { color: 0xffb43c }, at(0, 0, 0.1, 0, Math.PI / 2)); for (let i = 0; i < 9; i++) b.box(0.03 + i * 0.012, 0.03, 0.16, { color: 0xbfe8ff, glow: 0.5 }, at(0, 0.02 + i * 0.05 - i * i * 0.012, 0.3 + i * 0.2)); }],
  gloves: [(b) => { for (const s of [-1, 1]) b.box(0.07, 0.15, 0.04, { color: 0x19c0c8, rough: 0.8, glow: 0.15 }, at(s * 0.04, 0.02, 0.05, 0, 0.2, s * 0.15)); }],
  parts: [(b) => { for (const s of [-1, 1]) { b.cylinder(0.11, 0.09, 0.26, 7, { color: 0x8b879c, metal: 0.6, rough: 0.35 }, at(s * 0.3, 0.02, -0.1, 0, Math.PI / 2)); b.cylinder(0.05, 0.05, 0.12, 7, { color: 0xb01030 }, at(s * 0.3, 0.13, -0.1)); } }],
  bouquet: [(b) => { b.cylinder(0.12, 0.03, 0.26, 6, { color: 0x3a8a4a }, at(0, -0.12, 0.06, 0, Math.PI)); for (let i = 0; i < 6; i++) b.cylinder(0.045, 0.045, 0.045, 6, { color: [0xff5a8a, 0xffb43c, 0xf5f2ff][i % 3]!, glow: 0.2 }, at(Math.cos(i) * 0.08, -0.27, 0.06 + Math.sin(i) * 0.08)); }],
  light: [(b) => { b.cylinder(0.02, 0.018, 0.12, 6, { color: 0x3a3550 }, at(0, 0.03, 0.06, 0, Math.PI / 2)); b.cylinder(0.024, 0.024, 0.015, 7, { color: 0xfff2c8, glow: 4 }, at(0, 0.03, 0.125, 0, Math.PI / 2)); }],
  plug: [(b) => { b.box(0.07, 0.07, 0.09, { color: 0xeceaf6 }, at(0, 0.03, 0.09)); for (const s of [-1, 1]) b.box(0.012, 0.03, 0.05, { color: 0xffc766, metal: 0.8, rough: 0.3 }, at(s * 0.018, 0.03, 0.155)); b.cylinder(0.014, 0.014, 0.7, 5, { color: 0x15131c }, at(0, -0.3, 0.05)); }],
  shovel: [(b) => { b.cylinder(0.016, 0.016, 1.1, 5, { color: 0xa87a4a }, at(0, 0.1, 0.02)); b.box(0.22, 0.28, 0.02, { color: 0x9a97ae, metal: 0.6, rough: 0.4 }, at(0, 0.78, 0.02)); }],
  hammer: [(b) => { b.cylinder(0.014, 0.014, 0.34, 5, { color: 0xa87a4a }, at(0, 0.12, 0.02)); b.box(0.05, 0.06, 0.15, { color: 0x9a97ae, metal: 0.6 }, at(0, 0.28, 0.02)); }],
};

/** One blocky person, 1.78 m tall, feet at the origin, facing +Z. */
export class Person {
  readonly root = new Group();
  /** Everything above the ground, moved as one when somebody sits or lies down. */
  private readonly rig = new Group();
  private readonly held = new Map<Item, Object3D[]>();
  private readonly head = new Group();
  private readonly torso = new Group();
  private readonly mouth: Mesh | null = null;
  private readonly eyes: Mesh | null = null;
  private readonly arms: { upper: Group; fore: Group; side: number }[] = [];
  private readonly legs: { thigh: Group; shin: Group; side: number }[] = [];
  private readonly look: Look;
  readonly speaks: string;
  private readonly offset: number;
  private t = 0;
  private talk = 0;

  constructor(readonly name: string, private readonly surface: SurfaceMaterial) {
    const k = (this.look = LOOKS[name] ?? LOOKS.You!), c = k;
    this.speaks = AS[name] ?? name;
    this.root.add(this.rig);
    this.offset = name.length * 1.7 + name.charCodeAt(0);
    const cloth: Finish = { color: c.body, rough: 0.75 }, dark: Finish = { color: k.suit ? 0x15131c : 0x1b1824, rough: 0.8 }, skin: Finish = { color: k.skin, rough: 0.7 };
    const trim: Finish = { color: c.visor, glow: k.suit ? 0 : 1.1, rough: 0.5 }, hair: Finish = { color: k.tint, rough: 0.6 }, shoe: Finish = { color: 0x0c0b11, rough: 0.5 };
    const w = k.width ?? 1;

    const body = new Builder();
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
    if (k.wear === 'folds') for (const y of [0.24, 0.36, 0.48]) block(body, [0.34, 0.006], [0.34, 0.006], 0.008, { color: 0x9a97ae, rough: 0.9 }, 0, y, 0.128);
    if (k.wear === 'dirt') for (const [x, y, z, a] of [[-0.12, 0.3, 0.127, 0.11], [0.09, 0.47, 0.134, 0.09], [0.14, 0.22, 0.118, 0.08], [-0.04, 0.2, 0.116, 0.07]] as const) block(body, [a, 0.012], [a * 0.6, 0.012], a * 0.7, { color: 0x4b4350, rough: 1 }, x, y, z);
    if (k.vest) { for (const z of [-1, 1]) block(body, [0.44, 0.02], [0.36, 0.02], 0.38, { color: k.vest, glow: 0.35, rough: 0.7 }, 0, 0.18, z * 0.132); block(body, [0.41, 0.29], [0.4, 0.285], 0.04, { color: 0xf2f0ff, glow: 0.7 }, 0, 0.3, 0); }
    if (k.badge) block(body, [0.09, 0.015], [0.09, 0.015], 0.09, { color: 0x19f0f0, glow: 0.8 }, 0.1, 0.42, 0.14);
    if (k.scar) for (const [y, a] of [[0.63, 0.05], [0.67, 0.035]] as const) block(body, [0.012, a], [0.012, a], 0.05, { color: 0xc4473a, rough: 0.9 }, 0.062, y, 0.025);
    if (k.belt) { block(body, [0.4, 0.27], [0.4, 0.27], 0.06, { color: 0x6b4426, rough: 0.8 }, 0, 0.1, 0); for (const x of [-0.15, 0.13]) block(body, [0.09, 0.06], [0.08, 0.06], 0.13, { color: 0x8a5a32, rough: 0.8 }, x, 0.0, 0.15); }
    if (k.coat !== undefined) {
      const coat: Finish = { color: k.coat, rough: 0.85 };
      for (const s of [-1, 1]) block(body, [0.15 * w, 0.3], [0.2 * w, 0.34], 1.12, coat, s * 0.18 * w, -0.52, -0.02);
      block(body, [0.4 * w, 0.07], [0.5 * w, 0.09], 1.14, coat, 0, -0.52, -0.15);
      block(body, [0.36, 0.09], [0.4, 0.1], 0.13, coat, 0, 0.58, -0.08);
    }
    this.torso.add(this.mesh(body));
    this.torso.position.y = 0.92;

    const head = new Builder();
    if (k.hair === 'hood') {
      const cloth2: Finish = { color: k.coat ?? 0x4a4658, rough: 0.9 };
      block(head, [0.2, 0.27], [0.27, 0.29], 0.3, cloth2, 0, -0.03, -0.03);
      block(head, [0.15, 0.03], [0.17, 0.03], 0.18, { color: 0x0a090e, rough: 1 }, 0, 0.02, 0.112);
    } else if (k.hair === 'helmet') {
      const shell: Finish = { color: c.body, rough: 0.25, metal: 0.1 };
      block(head, [0.27, 0.31], [0.23, 0.27], 0.17, shell, 0, -0.02, 0.0);
      block(head, [0.2, 0.22], [0.275, 0.315], 0.14, shell, 0, 0.15, -0.005);
      block(head, [0.25, 0.05], [0.24, 0.05], 0.1, { color: c.visor, glow: 1.3, rough: 0.2 }, 0, 0.1, 0.145);
      block(head, [0.03, 0.3], [0.03, 0.33], 0.02, { color: c.visor, glow: 1.6 }, 0, 0.275, -0.01);
      block(head, [0.17, 0.05], [0.12, 0.05], 0.06, dark, 0, -0.01, 0.145);
    } else {
      block(head, [0.19, 0.21], [0.12, 0.16], 0.1, skin, 0, -0.01, 0.01);
      block(head, [0.195, 0.215], [0.195, 0.215], 0.12, skin, 0, 0.09, 0.005);
      block(head, [0.15, 0.17], [0.195, 0.215], 0.06, skin, 0, 0.21, 0);
      block(head, [0.022, 0.02], [0.04, 0.045], 0.06, skin, 0, 0.09, 0.122);
      for (const s of [-1, 1]) {
        block(head, [0.02, 0.05], [0.018, 0.035], 0.06, skin, s * 0.105, 0.09, -0.005);
        block(head, [0.055, 0.02], [0.055, 0.02], 0.014, { color: k.hair === 'quiff' ? 0x4a3020 : k.tint, rough: 0.8 }, s * 0.05, 0.178, 0.11, at(0, 0, 0, 0, 0, s * 0.02));
      }
      const put = (top: [number, number], bottom: [number, number], h: number, x: number, y: number, z: number) => block(head, top, bottom, h, hair, x, y, z);
      if (k.hair === 'quiff') { put([0.2, 0.21], [0.22, 0.245], 0.055, 0, 0.205, 0.0); put([0.17, 0.2], [0.2, 0.2], 0.08, 0.015, 0.255, 0.035); put([0.21, 0.05], [0.18, 0.05], 0.16, 0, 0.07, -0.105); }
      if (k.hair === 'tail') { put([0.17, 0.2], [0.225, 0.25], 0.09, 0, 0.198, 0.002); put([0.1, 0.03], [0.13, 0.03], 0.03, 0.03, 0.185, 0.113); put([0.215, 0.08], [0.17, 0.06], 0.17, 0, 0.05, -0.095); put([0.09, 0.09], [0.05, 0.05], 0.09, 0, 0.17, -0.17); put([0.08, 0.07], [0.03, 0.03], 0.3, 0, -0.1, -0.19); }
      if (k.hair === 'crest') { put([0.05, 0.2], [0.075, 0.24], 0.09, 0, 0.255, -0.02); put([0.055, 0.05], [0.04, 0.04], 0.14, 0, 0.12, -0.12); }
      if (k.hair === 'crop') { put([0.18, 0.21], [0.225, 0.25], 0.075, 0, 0.202, 0.002); put([0.21, 0.05], [0.19, 0.05], 0.13, 0, 0.09, -0.1); }
      if (k.hair === 'bob') { put([0.16, 0.18], [0.235, 0.25], 0.08, 0, 0.2, -0.01); put([0.22, 0.09], [0.24, 0.1], 0.2, 0, 0.0, -0.085); for (const s of [-1, 1]) put([0.035, 0.17], [0.04, 0.15], 0.21, s * 0.115, -0.005, -0.02); put([0.2, 0.03], [0.21, 0.03], 0.035, 0, 0.19, 0.11); }
      if (k.hair === 'long') { put([0.16, 0.19], [0.23, 0.255], 0.09, 0, 0.198, 0.0); put([0.22, 0.09], [0.26, 0.07], 0.36, 0, -0.16, -0.095); put([0.04, 0.15], [0.03, 0.07], 0.24, 0.115, -0.05, 0); }
      if (k.hair === 'short') { put([0.15, 0.2], [0.235, 0.255], 0.085, 0, 0.2, 0); put([0.09, 0.05], [0.13, 0.035], 0.07, -0.045, 0.165, 0.112); put([0.22, 0.07], [0.2, 0.05], 0.17, 0, 0.05, -0.1); put([0.04, 0.12], [0.03, 0.05], 0.12, 0.112, 0.08, 0); put([0.04, 0.13], [0.03, 0.09], 0.19, -0.112, 0.01, -0.01); put([0.06, 0.06], [0.03, 0.03], 0.07, 0.06, 0.27, -0.04); }
      if (k.hair === 'slick') { put([0.17, 0.21], [0.215, 0.24], 0.065, 0, 0.21, -0.004); put([0.205, 0.07], [0.17, 0.05], 0.15, 0, 0.075, -0.105); }
      if (k.beard) { block(head, [0.2, 0.2], [0.11, 0.17], 0.075, hair, 0, -0.03, 0.02); for (const s of [-1, 1]) block(head, [0.02, 0.09], [0.02, 0.12], 0.09, hair, s * 0.097, 0.04, 0.03); }
      if (k.glasses !== undefined) { for (const s of [-1, 1]) block(head, [0.075, 0.015], [0.065, 0.015], 0.045, { color: k.glasses, glow: k.glasses === 0x19f0f0 ? 0.9 : 0, rough: 0.15 }, s * 0.047, 0.12, 0.125); block(head, [0.2, 0.01], [0.2, 0.01], 0.012, shoe, 0, 0.152, 0.121); }
      const eyes = new Builder();
      for (const s of [-1, 1]) { block(eyes, [0.036, 0.01], [0.036, 0.01], 0.024, { color: 0xf4f0ff, rough: 0.4 }, s * 0.047, -0.012, 0); block(eyes, [0.017, 0.01], [0.017, 0.01], 0.024, shoe, s * 0.047, -0.012, 0.003); }
      this.eyes = this.mesh(eyes);
      this.eyes.position.set(0, 0.145, 0.111);
      const mouth = new Builder();
      block(mouth, [0.064, 0.012], [0.052, 0.012], 0.03, { color: 0x4c1a1e, rough: 0.8 }, 0, -0.022, 0);
      this.mouth = this.mesh(mouth);
      this.mouth.position.set(0, 0.063, k.beard ? 0.118 : 0.103);
      this.head.add(this.eyes, this.mouth);
      if (k.headset) { block(head, [0.24, 0.03], [0.24, 0.03], 0.018, dark, 0, 0.27, -0.02); block(head, [0.03, 0.06], [0.03, 0.06], 0.075, dark, 0.118, 0.085, -0.005); }
    }
    this.head.add(this.mesh(head));
    this.head.position.y = 0.75;
    this.torso.add(this.head);

    for (const side of [-1, 1]) {
      const upper = new Group(), fore = new Group(), a = new Builder(), f = new Builder();
      block(a, [0.13 * w, 0.14 * w], [0.095 * w, 0.1 * w], 0.31, cloth, 0, -0.29, 0);
      if (!k.suit) block(a, [0.012, 0.05], [0.012, 0.04], 0.25, trim, side * 0.058 * w, -0.25, 0);
      block(f, [0.095 * w, 0.1 * w], [0.07 * w, 0.075 * w], 0.25, cloth, 0, -0.25, 0);
      block(f, [0.065, 0.08], [0.05, 0.075], 0.1, k.suit ? skin : dark, 0, -0.35, 0);
      upper.add(this.mesh(a), fore);
      fore.add(this.mesh(f));
      fore.position.y = -0.28;
      upper.position.set(side * 0.265 * w, 0.55, 0);
      upper.rotation.order = fore.rotation.order = 'YXZ';
      this.torso.add(upper);
      this.arms.push({ upper, fore, side });

      const thigh = new Group(), shin = new Group(), th = new Builder(), sh = new Builder(), leg = k.suit ? dark : cloth;
      block(th, [0.165 * w, 0.18 * w], [0.12 * w, 0.13 * w], 0.45, leg, 0, -0.43, 0);
      block(sh, [0.12 * w, 0.13 * w], [0.095 * w, 0.1 * w], 0.42, leg, 0, -0.42, 0);
      if (!k.suit) block(th, [0.012, 0.05], [0.012, 0.04], 0.36, trim, side * 0.074 * w, -0.4, 0);
      block(sh, [0.1, 0.14], [0.115, 0.27], 0.1, shoe, 0, -0.5, 0.05);
      thigh.add(this.mesh(th), shin);
      shin.add(this.mesh(sh));
      shin.position.y = -0.42;
      thigh.position.set(side * 0.095 * w, 0.92, 0);
      this.rig.add(thigh);
      this.legs.push({ thigh, shin, side });
    }
    this.rig.add(this.torso);
    this.root.scale.setScalar(k.height ?? 1);
  }

  private mesh(b: Builder): Mesh {
    const m = new Mesh(b.build(), this.surface);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /** Puts something in their hands, or nothing. */
  hold(item: Item | undefined, both: boolean): void {
    if (item && !this.held.has(item)) {
      const [right, left, front] = ITEMS_BUILT[item] ?? [];
      const parts: Object3D[] = [];
      for (const [make, to] of [[right, both ? null : this.arms[0]!.fore], [left, this.arms[1]!.fore], [front, item === 'moth' ? this.head : this.torso], [both ? right : undefined, this.torso]] as const) {
        if (!make || !to) continue;
        const b = new Builder();
        make(b);
        const m = this.mesh(b);
        // In one hand: up and forward follow the forearm. In both: centred before the chest.
        if (to === this.arms[0]!.fore || to === this.arms[1]!.fore) { m.position.y = -0.36; m.rotation.x = Math.PI / 2; } else if (to === this.torso) m.position.set(0, 0.2, 0.36);
        to.add(m);
        parts.push(m);
      }
      this.held.set(item, parts);
    }
    this.held.forEach((parts, name) => parts.forEach((m) => (m.visible = name === item)));
    this.item = item;
  }
  private item: Item | undefined;

  /** `turn` looks sideways without moving the feet. */
  update(dt: number, pose: Pose, talking: boolean, turn = 0): void {
    this.t += dt;
    const t = this.t + this.offset, k = this.look, going = pose === 'walk' || pose === 'leave' || pose === 'cross';
    this.talk += ((talking ? 1 : 0) - this.talk) * Math.min(1, dt * 9);
    const a = this.talk, beat = Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1), stride = going ? Math.sin(this.t * 5.6) : 0;
    const [drop, thighs, shins, bend] = LEGS[pose] ?? [0, 0, 0, 0], nod = pose === 'down' || pose === 'hug' ? 0.42 : pose === 'floor' || this.item === 'card' || this.item === 'slip' || this.item === 'letter' ? 0.12 : 0;
    this.rig.position.y = -drop;
    this.rig.rotation.x = 0;
    if (pose === 'lie') { this.rig.position.y = 0.13; this.rig.rotation.x = -Math.PI / 2; }
    this.torso.rotation.set(bend + Math.sin(t * 1.6) * 0.008 + (going ? 0.04 : 0), Math.sin(t * 0.5) * 0.035 + stride * 0.06, Math.sin(t * 0.37) * 0.012);
    this.torso.position.y = 0.92 + Math.sin(t * 1.6) * 0.003 + Math.abs(stride) * 0.02;
    this.head.rotation.set(nod - bend * 0.6 + Math.sin(t * 3.1) * 0.05 * a + Math.sin(t * 0.8) * 0.015, turn + Math.sin(t * 0.7) * 0.06 + beat * 0.09 * a, Math.sin(t * 1.3) * 0.045 * a);
    if (this.mouth) this.mouth.scale.y = 0.18 + a * Math.abs(Math.sin(t * 13) * Math.sin(t * 5.3 + 0.6)) * 1.25;
    if (this.eyes) this.eyes.scale.y = (t * 0.31) % 1 > 0.965 ? 0.1 : 1;
    for (const { upper, fore, side } of this.arms) {
      const right = side < 0, arm = (ux: number, uy: number, uz: number, fx: number, fy = 0) => { upper.rotation.set(ux, side * uy, side * uz); fore.rotation.set(fx, side * fy, 0); };
      const both = ARMS[pose], one = right ? RIGHT[pose] : pose === 'neck' ? RIGHT.ear : undefined;
      if (right && this.item === 'mic' && pose !== 'gasp') arm(-0.6 - a * 0.05, -0.2, 0.1, -1.92 + Math.sin(t * 2) * 0.02, -0.62);
      else if (pose === 'wave' && right) arm(-2.5 + Math.sin(t * 6) * 0.35, 0, 0.25, -0.3);
      else if (one) arm(...one);
      else if (both) arm(...both);
      else if (right && this.item && ITEMS_BUILT[this.item]?.[0]) arm(-0.35 - a * 0.08 * (1 + beat), -0.15, 0.06, -1.2 + Math.sin(t * 1.1) * 0.03, -0.3);
      else if (k.pose === 'crossed' && pose === 'stand') {
        const lift = side > 0 ? a * Math.max(0, beat) * 0.35 : 0;
        arm(-0.62 - lift, 0.1, 0.1, -1.25 + lift, -1.15);
      } else if (pose === 'sit' || pose === 'floor' || pose === 'perch') arm(-0.35 - a * 0.25 * (1 + side * beat), 0, 0.12, pose === 'floor' ? -0.9 : -0.75 - a * 0.4, -0.25);
      else {
        const g = a * (side > 0 ? 0.65 + beat * 0.4 : 0.25 - beat * 0.3);
        arm(-0.06 - g * 0.55 + stride * side * 0.5, 0, 0.09 + g * 0.12, -0.22 - g * 1.5 - (going ? 0.35 : 0), -0.15);
      }
    }
    for (const { thigh, shin, side } of this.legs) {
      const s = stride * -side;
      thigh.rotation.set(thighs + s * 0.5, side * (pose === 'floor' ? 0.25 : 0.1), side * 0.035);
      shin.rotation.x = going ? Math.max(0, Math.cos(this.t * 5.6) * -side) * 0.75 + 0.05 : shins + (pose === 'lie' && side > 0 ? Math.max(0, Math.sin(t * 7)) * 0.12 : 0);
    }
  }

  addTo(parent: Object3D): this {
    parent.add(this.root);
    return this;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
  }
}
