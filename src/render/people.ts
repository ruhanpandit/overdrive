import { BoxGeometry, Group, Matrix4, Mesh, type BufferGeometry, type Object3D } from 'three';
import { CAST } from '../data/scenes';
import { at, Builder, type Finish, type SurfaceMaterial } from './surface';

type Hair = 'quiff' | 'tail' | 'crest' | 'crop' | 'bob' | 'long' | 'slick' | 'helmet';
interface Look { skin: number; hair: Hair; tint: number; height?: number; width?: number; coat?: boolean; suit?: boolean; beard?: boolean; glasses?: number; mic?: boolean; pose?: 'crossed' }

const LOOKS: Record<string, Look> = {
  You: { skin: 0xb98a68, hair: 'helmet', tint: 0 },
  Juno: { skin: 0x9a6242, hair: 'quiff', tint: 0xf2eee4, suit: true, mic: true },
  Vega: { skin: 0xc98f6a, hair: 'tail', tint: 0x1b1420 },
  Onyx: { skin: 0x7d4e36, hair: 'crest', tint: 0x8d5cff, height: 1.04, pose: 'crossed' },
  Kestrel: { skin: 0xd9a585, hair: 'crop', tint: 0x7a2c14, height: 1.06, width: 1.2, beard: true, pose: 'crossed' },
  Prism: { skin: 0xe0b48f, hair: 'bob', tint: 0x14304a, height: 0.95, glasses: 0x19f0f0 },
  Halo: { skin: 0x8a5a3c, hair: 'helmet', tint: 0, height: 1.02 },
  Sable: { skin: 0xb07a58, hair: 'long', tint: 0xd9d6e4, coat: true },
  Vane: { skin: 0xe4c4ae, hair: 'slick', tint: 0x9d9aa8, height: 1.05, coat: true, suit: true, glasses: 0x0a0a0e },
};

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

export type Pose = 'stand' | 'walk';

/** One blocky person, 1.78 m tall, feet at the origin, facing +Z. */
export class Person {
  readonly root = new Group();
  private readonly head = new Group();
  private readonly torso = new Group();
  private readonly mouth: Mesh | null = null;
  private readonly eyes: Mesh | null = null;
  private readonly arms: { upper: Group; fore: Group; side: number }[] = [];
  private readonly legs: { thigh: Group; shin: Group; side: number }[] = [];
  private readonly look: Look;
  private readonly offset: number;
  private t = 0;
  private talk = 0;

  constructor(readonly name: string, private readonly surface: SurfaceMaterial) {
    const c = CAST[name]!, k = (this.look = LOOKS[name] ?? LOOKS.You!);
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
      // Shirt, tie and lapels.
      block(body, [0.17, 0.02], [0.05, 0.02], 0.36, { color: name === 'Juno' ? 0x15131c : 0xe8e4f0, rough: 0.7 }, 0, 0.24, 0.125 * w);
      block(body, [0.05, 0.02], [0.065, 0.02], 0.3, { color: name === 'Juno' ? 0xf5f2ff : 0xc8102e, glow: name === 'Juno' ? 0.5 : 0.2, rough: 0.6 }, 0, 0.27, 0.137 * w);
      for (const s of [-1, 1]) block(body, [0.09, 0.025], [0.03, 0.02], 0.36, { color: name === 'Juno' ? 0xffffff : 0x26222f, rough: 0.6 }, s * 0.115, 0.23, 0.128 * w, at(0, 0, 0, 0, 0, s * -0.06));
    } else {
      // Race suit: collar, belt, a stripe down each side and a number panel.
      block(body, [0.18, 0.18], [0.2, 0.19], 0.045, dark, 0, 0.625, 0);
      block(body, [0.37 * w, 0.23 * w], [0.37 * w, 0.23 * w], 0.05, dark, 0, 0.14, 0);
      block(body, [0.15, 0.02], [0.12, 0.02], 0.11, { color: 0xeceaf6, rough: 0.6 }, 0.0, 0.39, 0.128 * w);
      for (const s of [-1, 1]) block(body, [0.035, 0.02], [0.03, 0.02], 0.36, trim, s * 0.16 * w, 0.2, 0.122 * w);
    }
    if (k.coat) {
      const coat: Finish = { color: name === 'Vane' ? 0x15131c : 0x4a4658, rough: 0.85 };
      for (const s of [-1, 1]) block(body, [0.15 * w, 0.3], [0.2 * w, 0.34], 1.12, coat, s * 0.18 * w, -0.52, -0.02);
      block(body, [0.4 * w, 0.07], [0.5 * w, 0.09], 1.14, coat, 0, -0.52, -0.15);
      block(body, [0.36, 0.09], [0.4, 0.1], 0.13, coat, 0, 0.58, -0.08);
    }
    this.torso.add(this.mesh(body));
    this.torso.position.y = 0.92;

    const head = new Builder();
    if (k.hair === 'helmet') {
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
      if (k.mic) { block(head, [0.24, 0.03], [0.24, 0.03], 0.018, dark, 0, 0.27, -0.02); block(head, [0.03, 0.06], [0.03, 0.06], 0.075, dark, 0.118, 0.085, -0.005); }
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
      if (k.mic && side < 0) {
        block(f, [0.035, 0.035], [0.028, 0.028], 0.2, dark, 0, 0, 0, at(0, -0.31, -0.03, 0, Math.PI / 2 + 0.2));
        block(f, [0.06, 0.06], [0.06, 0.06], 0.07, { color: 0xf5f2ff, glow: 0.4, rough: 0.5 }, 0, 0.19, 0, at(0, -0.31, -0.03, 0, Math.PI / 2 + 0.2));
      }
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
      this.root.add(thigh);
      this.legs.push({ thigh, shin, side });
    }
    this.root.add(this.torso);
    this.root.scale.setScalar(k.height ?? 1);
  }

  private mesh(b: Builder): Mesh {
    const m = new Mesh(b.build(), this.surface);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /** `turn` looks sideways without moving the feet. */
  update(dt: number, pose: Pose, talking: boolean, turn = 0): void {
    this.t += dt;
    const t = this.t + this.offset, k = this.look;
    this.talk += ((talking ? 1 : 0) - this.talk) * Math.min(1, dt * 9);
    const a = this.talk, beat = Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1), stride = pose === 'walk' ? Math.sin(this.t * 5.6) : 0;
    this.torso.rotation.set(Math.sin(t * 1.6) * 0.008 + (pose === 'walk' ? 0.04 : 0), Math.sin(t * 0.5) * 0.035 + stride * 0.06, Math.sin(t * 0.37) * 0.012);
    this.torso.position.y = 0.92 + Math.sin(t * 1.6) * 0.003 + (pose === 'walk' ? Math.abs(stride) * 0.02 : 0);
    this.head.rotation.set(Math.sin(t * 3.1) * 0.05 * a + Math.sin(t * 0.8) * 0.015, turn + Math.sin(t * 0.7) * 0.06 + beat * 0.09 * a, Math.sin(t * 1.3) * 0.045 * a);
    if (this.mouth) this.mouth.scale.y = 0.18 + a * Math.abs(Math.sin(t * 13) * Math.sin(t * 5.3 + 0.6)) * 1.25;
    if (this.eyes) this.eyes.scale.y = (t * 0.31) % 1 > 0.965 ? 0.1 : 1;
    for (const { upper, fore, side } of this.arms) {
      if (k.mic && side < 0) {
        // Microphone up to the mouth.
        upper.rotation.set(-0.6 - a * 0.05, 0.2, -0.1);
        fore.rotation.set(-1.92 + Math.sin(t * 2) * 0.02, 0.62, 0);
      } else if (k.pose === 'crossed' && pose === 'stand') {
        const lift = side > 0 ? a * Math.max(0, beat) * 0.35 : 0;
        upper.rotation.set(-0.62 - lift, side * 0.1, side * 0.1);
        fore.rotation.set(-1.25 + lift, side * -1.15, 0);
      } else {
        const g = a * (side > 0 ? 0.65 + beat * 0.4 : 0.25 - beat * 0.3);
        upper.rotation.set(-0.06 - g * 0.55 + stride * side * 0.5, 0, side * (0.09 + g * 0.12));
        fore.rotation.set(-0.22 - g * 1.5 - (pose === 'walk' ? 0.35 : 0), side * -0.15, 0);
      }
    }
    for (const { thigh, shin, side } of this.legs) {
      const s = stride * -side;
      thigh.rotation.set(pose === 'walk' ? s * 0.5 : 0, side * 0.1, side * 0.035);
      shin.rotation.x = pose === 'walk' ? Math.max(0, Math.cos(this.t * 5.6) * -side) * 0.75 + 0.05 : 0;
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
