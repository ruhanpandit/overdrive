import { Vector3, type Group, type PerspectiveCamera } from 'three';
import type { Heard } from '../audio/scene';
import type { CarId } from '../data/cars';
import type { Cam, Mark, View } from '../data/scenes';
import { emptySample, sampleAt, type Track } from '../sim/track';
import type { CarView } from './carView';
import { DROP, type Person } from './people';
import { PROP_AT } from './props';
import { ROOM } from './sets';

export interface Actor { name: string; car: CarId; view: CarView; mark: Mark }
export interface Extra { person: Person; mark: Mark }
export interface Dressing { root: Group; mark: Mark }
/** What the camera needs to know besides the view itself. */
export interface Take { /** Moves each driving shot to another stretch of road. */ n: number; roll?: [from: number, speed: number]; /** Who stands at the back of the set in a conversation. */ back?: string }

type Spot = [side: number, along: number];
const DRIVING: readonly Cam[] = ['front', 'side', 'chase', 'post'];
const PARKED: Partial<Record<Cam, Spot[]>> = { grid: [[-2.6, 0], [2.6, -5], [-2.6, -10], [2.6, -15], [-2.6, -20], [2.6, -25]], face: [[-2.2, 0], [2.2, 0]] };
const ROLLING: Spot[] = [[0, 0], [3.4, -8], [-3.2, -13], [2.8, -20], [-2.6, -26], [1, -33]];
/** Where parked cars wait behind people: to the side, metres back, and turned by. */
const BACKDROP: [side: number, along: number, turn: number][] = [[1.75, -4.3, 0.5], [-2.8, -6.2, -0.35]];
/** Named places as parts of a lap, and metres to the right of the road. */
const SPOTS: Record<string, Partial<Record<string, number>> & { any: number; off?: number }> = {
  nine: { any: 0.687, orbit: 0.669 }, grid: { any: 0.994 }, line: { any: 0.004 }, quay: { any: 0.035 }, bridge: { any: 0.245 }, infield: { any: 0.03, off: -21 },
};
/** Time runs slower once something has blown up. */
const SLOW = 0.32, FAR = { along: 1.6, side: 0.15 }, WALK = 0.95, GLIDE = 2.4, DEG = Math.PI / 180;

/** Films cars and people on a real track without a race: places them, and moves the camera for one view at a time. */
export class Cinema {
  private view: View = { cam: 'place', at: 'road', people: [], cars: [], props: [] };
  private cast: Actor[] = [];
  private people: Extra[] = [];
  private props: Dressing[] = [];
  private take: Take = { n: 0 };
  private off = 0;
  private slowed = false;
  private tipped = -1;
  private setOff = -1;
  /** Whose line it is. */
  speaker = '';
  private t = 0;
  private start = 0;
  private readonly s = emptySample();
  private readonly look = new Vector3();
  private readonly heard: (Heard & { last: number })[] = [];
  private readonly rel = new Vector3();
  private readonly right = new Vector3();
  /** Where the star is, for shadows. */
  readonly focus = new Vector3();

  constructor(private readonly track: Track, private readonly theme: string, private readonly camera: PerspectiveCamera) {}

  begin(view: View, cast: Actor[], people: Extra[], props: Dressing[], take: Take): void {
    Object.assign(this, { view, cast, people, props, take, t: 0, slowed: false, tipped: -1, setOff: -1, off: 0 });
    this.heard.length = 0;
    const spot = view.spot ? SPOTS[view.spot] : undefined, { n } = this.track;
    this.off = spot?.off ?? 0;
    // People stay where they are for the whole scene. Driving shots each find a straight piece of road.
    if (spot) this.start = (spot[this.theme] ?? spot.any) * n;
    else if (view.cam === 'grid') this.start = n - 8;
    else this.start = this.straight((view.people.length || view.cam === 'set' ? 0.12 : (take.n * 0.31 + 0.12) % 1) * n);
  }

  /** Sets off whatever moves on its own, slows time for a bang, or knocks the camera over. */
  cue(what: string): void {
    if (what === 'boom' || what === 'flare') this.slowed = true;
    if (what === 'tip') this.tipped = this.t;
    if (what === 'span' || what === 'bird') this.setOff = this.t;
  }

  private get first(): boolean {
    const [a, b] = this.people;
    return !b || !!this.view.props.length || (this.take.back ?? a!.mark.name) === a!.mark.name;
  }
  /** True when the star is filmed from behind the usual side of the set. */
  get reversed(): boolean { return this.view.cam === 'over' && !this.first; }
  /** Direction of the road at the start of the shot. */
  get facing(): { tx: number; tz: number } { return this.track.samples[(Math.round(this.start) + this.track.n) % this.track.n]!; }
  get star(): Mark | undefined { return this.cast[0]?.mark; }
  get pace(): number { return this.slowed ? 0.55 : 1; }

  private straight(near: number): number {
    const { n, samples } = this.track, reach = Math.round(n * 0.12);
    let best = 0, least = Infinity;
    for (let i = Math.round(near) - reach; i < near + reach; i += 6) {
      let bend = 0;
      for (let q = -10; q < 90; q += 5) bend = Math.max(bend, Math.abs(samples[(i + q + n * 2) % n]!.k));
      if (bend < least) { least = bend; best = (i + n) % n; }
    }
    return best;
  }

  /** A point `along` metres from the start of the shot, `side` metres right of the centre and `up` above the ground. `onRoad` keeps it between the walls. */
  at(along: number, side: number, up: number, out: Vector3, onRoad = false): Vector3 {
    if (this.view.at !== 'road') {
      Object.assign(this.s, { tx: 0, tz: 1, grade: 0 });
      const x = Math.max(0.4 - ROOM.wide, Math.min(ROOM.wide - 0.4, side)), z = Math.max(0.5 - ROOM.long, Math.min(ROOM.long - 0.5, along));
      return out.set(-x, ROOM.height + up, z);
    }
    sampleAt(this.track, this.start + along / this.track.ds, this.s);
    const room = this.s.w / 2 - 1.3, d = onRoad ? Math.max(-room, Math.min(room, side)) : side + this.off;
    return out.set(this.s.x - this.s.tz * d, this.s.y + up, this.s.z + this.s.tx * d);
  }

  /** Like `at`, but measured from a camera gliding down the road. */
  ahead(along: number, side: number, up: number, out: Vector3): Vector3 { return this.at(along + (this.view.cam === 'place' ? this.t * GLIDE : 0), side, up, out); }

  /** The first two cars as heard from the camera. In a cabin, the engine is all around. */
  hear(dt: number): Heard[] {
    if (this.view.at === 'cabin') return [{ speed: 44, distance: 5, closing: 0, pan: 0, boost: false }];
    this.right.setFromMatrixColumn(this.camera.matrixWorld, 0);
    const { cam } = this.view, rolls = DRIVING.includes(cam) || this.cast.some((c) => c.mark.pose === 'drive');
    this.cast.slice(0, 2).forEach(({ view }, k) => {
      const distance = this.rel.copy(view.root.position).sub(this.camera.position).length(), h = (this.heard[k] ??= { speed: 0, distance, closing: 0, pan: 0, boost: false, last: distance });
      h.speed = !rolls ? 0 : cam === 'post' ? 60 : 48;
      h.closing = dt > 0 ? (h.last - distance) / dt * (cam === 'post' ? 1.8 : 0) : 0;
      h.last = h.distance = distance;
      h.pan = distance > 0.1 ? this.rel.dot(this.right) / distance : 0;
    });
    return this.heard;
  }

  /** Places the people for this kind of shot and has the speaker talk. */
  private act(dt: number, t: number): void {
    const { cam } = this.view, n = this.people.length;
    this.people.forEach(({ person, mark }, k) => {
      const pose = mark.pose ?? 'stand', way = cam === 'walk' && k < 2 ? 'walk' : pose;
      let side = 0, along = 0, turn = 0, head = 0;
      if (cam === 'over' && k < 2) { if ((k === 0) !== this.first) { along = FAR.along; side = FAR.side; turn = Math.PI; } }
      else if (cam === 'two' && k < 2) { side = k ? 0.52 : -0.52; turn = k ? 0.75 : -0.75; }
      else if (cam === 'walk' && k < 2) { along = -3.2 + t * WALK - k * 0.35; side = k ? 1 : 0; }
      else if (cam === 'crew') { along = k % 2 ? -0.25 : 0; side = (k - (n - 1) / 2) * 0.88; }
      else if (cam === 'desk' && k) { along = -0.1; side = k % 2 ? 1.25 : -1.25; turn = k % 2 ? 0.55 : -0.55; }
      else if (cam === 'talk' || cam === 'low' || cam === 'desk') { turn = cam === 'low' ? 0.12 : -0.12; head = -turn * 0.8; }
      side = mark.side ?? side; along = mark.along ?? along;
      if (mark.turn !== undefined) turn = mark.turn * DEG;
      if (pose === 'leave' && way !== 'walk') { along += Math.cos(turn) * WALK * t; side -= Math.sin(turn) * WALK * t; }
      if (pose === 'cross') { side -= WALK * t; turn = Math.PI / 2; }
      this.at(along, side, pose === 'hang' ? 3.05 : 0, person.root.position);
      person.root.rotation.y = Math.atan2(this.s.tx, this.s.tz) + turn;
      person.update(dt, way, person.speaks === this.speaker, head);
    });
    this.at(0, 0, 0, this.focus);
    if (cam === 'walk' && this.people[0]) this.focus.copy(this.people[0].person.root.position);
  }

  private dress(t: number): void {
    for (const { root, mark } of this.props) {
      const base = PROP_AT[mark.name as keyof typeof PROP_AT] ?? [0, 0, 0], trails = mark.name === 'sled' && this.view.cam === 'walk';
      this.at(trails ? -4.75 + t * WALK : mark.along ?? base[1], mark.side ?? base[0], 0, root.position);
      root.rotation.set(-Math.atan(this.s.grade), Math.atan2(this.s.tx, this.s.tz) + (mark.turn ?? base[2]) * DEG, 0, 'YXZ');
      const child = root.children[0]!;
      (child.userData.moves as ((t: number, age: number) => void) | undefined)?.(this.setOff < 0 ? -1 : t - this.setOff, t);
    }
  }

  /** `still` holds the camera steady for players who asked for less motion. */
  update(real: number, still: boolean): void {
    const dt = this.slowed ? real * SLOW : real;
    this.t += dt;
    const { camera, look, view: { cam, lens } } = this, t = this.t, ct = still ? 1.5 : t, rolls = DRIVING.includes(cam);
    const speed = this.take.roll?.[1] ?? 38, lead = (this.take.roll?.[0] ?? 0) + speed * t, staged = this.people.length > 0;
    this.cast.forEach(({ view, mark }, k) => {
      const moves = rolls || mark.pose === 'drive', spots = rolls ? ROLLING : PARKED[cam] ?? (staged || cam === 'set' ? BACKDROP : ROLLING), spot = spots[k] ?? [0, -k * 8];
      const side = (mark.side ?? spot[0]) + (moves ? Math.sin(t * 0.7 + k * 2) * 0.2 : 0);
      let along = mark.along ?? spot[1];
      if (moves) along += lead;
      if (mark.variant === 'creep') along += Math.min(1.8, t * 0.75);
      this.at(along, side, 0, view.root.position, moves);
      const turn = mark.turn !== undefined ? mark.turn * DEG : mark.side === undefined && !moves && !PARKED[cam] ? BACKDROP[k]?.[2] ?? 0 : 0;
      view.root.rotation.set(-Math.atan(this.s.grade), Math.atan2(this.s.tx, this.s.tz) + turn, 0, 'YXZ');
      view.update({ speed: moves ? speed : mark.variant === 'creep' && t < 2.4 ? 0.75 : 0, steer: 0, yawRate: 0, accel: 0, braking: false, boosting: false, dt });
    });
    if (rolls) this.at(lead, 0, 0, this.focus, true); else this.at(0, 0, 0, this.focus);
    if (staged) this.act(dt, t);
    if (this.view.cam === 'post') this.at(-14, 0, 0, this.focus);
    this.dress(t);

    const p = camera.position, star = this.people[0], tall = star ? (star.person.root.scale.y - 1) * 1.5 : 0, drop = (DROP[star?.mark.pose ?? 'stand'] ?? 0) - tall;
    let fov = 40, roll = 0;
    if (cam === 'place') {
      this.at(ct * GLIDE, Math.sin(ct * 0.2) * 3, 4.6 - Math.min(2.2, ct * 0.3), p);
      this.at(ct * GLIDE + 46, 0, 4.4, look);
      this.focus.copy(p);
      fov = 55;
    } else if (cam === 'grid') {
      this.at(9 - ct * 1.7, 0.4, 1.25, p);
      this.at(-9 - ct * 1.7, -0.6, 0.5, look);
      fov = 50;
    } else if (cam === 'face') {
      this.at(8.6, -2.4 + ct * 0.5, 1.1, p);
      this.at(0, -0.4 + ct * 0.1, 0.8, look);
      fov = 46;
    } else if (cam === 'front') {
      this.at(lead + 8.5 + ct * 0.25, 2.6 - ct * 0.25, 0.95, p, true);
      this.at(lead - 3, 0, 0.4, look, true);
    } else if (cam === 'side') {
      this.at(lead + 4.2 - ct * 0.4, 5.2, 0.85, p, true);
      this.at(lead - 1.4, -1.6, 0.45, look, true);
      fov = 50;
    } else if (cam === 'chase') {
      // Far enough back to hold everybody in shot.
      const last = Math.min(0, ...this.cast.map((c, k) => c.mark.along ?? (ROLLING[k] ?? [0, 0])[1]));
      this.at(lead + last - 9 + ct * 0.35, 2.6 - ct * 0.3, 2.5, p, true);
      this.at(lead + last + 12, 0, -0.5, look, true);
      fov = 50;
    } else if (cam === 'post') {
      this.at(1.4, -5.6, 0.42, p);
      this.at(-26, -0.9, 1.3, look);
      fov = 42;
      if (this.tipped >= 0) { const f = Math.min(1, (t - this.tipped) / 0.45); roll = 1.35 * f * f + (f === 1 ? Math.sin((t - this.tipped) * 22) * 0.06 * Math.exp(-(t - this.tipped) * 3) : 0); }
    } else if (cam === 'talk') {
      this.at(2.3 - Math.min(0.3, ct * 0.03), 0.6, 1.6 - drop, p);
      this.at(0, -0.14, 1.535 - drop, look);
      fov = 34;
    } else if (cam === 'low') {
      this.at(3 - ct * 0.05, -0.85 + ct * 0.04, 0.78, p);
      this.at(0, 0.05, 1.28 - drop, look);
      fov = 42;
    } else if (cam === 'two') {
      this.at(3.7 - ct * 0.05, 0.25 - ct * 0.03, 1.5, p);
      this.at(0, 0, 1.36 - drop / 2, look);
      fov = 36;
    } else if (cam === 'over') {
      const slide = Math.min(0.12, ct * 0.01);
      if (this.first) { this.at(FAR.along + 1.35, 1.12, 1.62, p); this.at(0, 0.2 + slide, 1.46 - drop, look); } else { this.at(-1.35, -0.97, 1.62, p); this.at(FAR.along, FAR.side - 0.2 - slide, 1.46 - drop, look); }
      fov = 32;
    } else if (cam === 'walk') {
      this.at(-3.2 + t * WALK + 3.5 - ct * 0.1, 0.7, 1.15, p);
      this.at(-3.2 + t * WALK, -0.1, 1.34, look);
      fov = 44;
    } else if (cam === 'crew') {
      this.at(6.1 - ct * 0.1, 0.7 - ct * 0.06, 1.25, p);
      this.at(0, 0, 0.98, look);
      fov = 44;
    } else if (cam === 'desk') {
      this.at(4.9 - Math.min(1.7, ct * 0.13), -1 + ct * 0.06, 1.5, p);
      this.at(0, 0, 1.24 - drop / 2, look);
      fov = 38;
    } else {
      const [a, side, up, la, ls, lu, wide] = lens!, inward = Math.min(0.1, ct * 0.009);
      this.at(a! + (la! - a!) * inward, side! + (ls! - side!) * inward, up! + (lu! - up!) * inward, p);
      this.at(la!, ls!, lu!, look);
      fov = wide!;
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    if (roll) camera.rotateZ(roll);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
}
