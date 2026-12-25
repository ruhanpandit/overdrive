import { Vector3, type PerspectiveCamera } from 'three';
import type { Heard } from '../audio/scene';
import type { CarId } from '../data/cars';
import { PEOPLE_CAMS, type Cam, type View } from '../data/scenes';
import { emptySample, sampleAt, type Track } from '../sim/track';
import type { CarView } from './carView';
import type { Person } from './people';
import { ROOM } from './sets';

export interface Actor { name: string; car: CarId; view: CarView }
/** Metres behind the star and to the side for each car in a shot. */
type Spot = [back: number, side: number];
const PARKED: readonly Cam[] = ['grid', 'orbit', 'face', ...PEOPLE_CAMS];
const SPOTS: Partial<Record<Cam, Spot[]>> = {
  grid: [[0, -2.6], [5, 2.6], [10, -2.6], [15, 2.6], [20, -2.6], [25, 2.6]],
  face: [[0, -2.2], [0, 2.2]],
  side: [[0, -1.5], [5, -4.8], [-7, -4.6]],
};
const ROLLING: Spot[] = [[0, 0], [8, 3.4], [13, -3.2], [20, 2.8], [26, -2.6], [33, 1]];

/** Where parked cars wait behind people: metres back, to the side, and turned by. */
const BACKDROP: [back: number, side: number, turn: number][] = [[4.3, 1.75, 0.5], [6.2, -2.8, -0.35]];
/** Seconds into a shot when something explodes. Time then slows down. */
const BOOM_AT = 1.25, SLOW = 0.32;
/** Two people talking keep their places from cut to cut, whoever is on camera. */
const FAR = { along: 1.6, side: 0.15 };

/** Films cars and people on a real track without a race: places them, and moves the camera for one shot at a time. */
export class Cinema {
  private cam: Cam = 'place';
  private cast: Actor[] = [];
  private people: Person[] = [];
  private room = false;
  private boom = false;
  private wall = 0;
  private slowed = false;
  /** Turns true for the frame in which something explodes. */
  bang = false;
  readonly bangAt = new Vector3();
  readonly bangPush = new Vector3();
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

  constructor(private readonly track: Track, private readonly camera: PerspectiveCamera) {}

  /** `take` moves each shot to a different stretch of road. */
  begin(view: View, cast: Actor[], people: Person[], take: number, boom: boolean): void {
    const { cam } = view;
    this.cam = cam;
    this.cast = cast;
    this.people = people;
    this.room = view.at !== 'road';
    this.boom = boom;
    this.bang = false;
    this.t = this.wall = 0;
    this.slowed = false;
    this.heard.length = 0;
    // Line-ups happen on the grid. Everything else looks for a straight piece of road.
    this.start = cam === 'grid' ? this.track.n - 8 : this.straight(((take * 0.31 + 0.12) % 1) * this.track.n);
  }

  /** True when the star is filmed from behind the usual side of the set. */
  get reversed(): boolean { return this.cam === 'over' && !this.first; }

  /** Direction of the road at the start of the shot. */
  get facing(): { tx: number; tz: number } {
    return this.track.samples[(Math.round(this.start) + this.track.n) % this.track.n]!;
  }

  /** How fast time runs: slower once something has blown up. */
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

  /** A point `along` metres from the start of the shot, `side` metres right of the centre and `up` above the road. */
  private at(along: number, side: number, up: number, out: Vector3): Vector3 {
    if (this.room) {
      Object.assign(this.s, { tx: 0, tz: 1, grade: 0 });
      const x = Math.max(0.4 - ROOM.wide, Math.min(ROOM.wide - 0.4, side)), z = Math.max(0.5 - ROOM.long, Math.min(ROOM.long - 0.5, along));
      return out.set(-x, ROOM.height + up, z);
    }
    sampleAt(this.track, this.start + along / this.track.ds, this.s);
    const room = this.s.w / 2 - 1.3, d = Math.max(-room, Math.min(room, side));
    return out.set(this.s.x - this.s.tz * d, this.s.y + up, this.s.z + this.s.tx * d);
  }

  /** The first two cars as heard from the camera. */
  hear(dt: number): Heard[] {
    this.right.setFromMatrixColumn(this.camera.matrixWorld, 0);
    const parked = PARKED.includes(this.cam);
    this.cast.slice(0, 2).forEach(({ view }, k) => {
      const distance = this.rel.copy(view.root.position).sub(this.camera.position).length(), h = (this.heard[k] ??= { speed: 0, distance, closing: 0, pan: 0, boost: false, last: distance });
      h.speed = parked ? 0 : this.cam === 'pass' ? 60 : 48;
      h.closing = dt > 0 ? (h.last - distance) / dt * (this.cam === 'pass' ? 1.8 : 0) : 0;
      h.last = h.distance = distance;
      h.pan = distance > 0.1 ? this.rel.dot(this.right) / distance : 0;
      h.boost = k === 0 && this.cam === 'pass' && this.t > 2.1;
    });
    return this.heard;
  }

  /** In a conversation: is the star the one who stands nearer the back wall? */
  private get first(): boolean {
    const [a, b] = this.people;
    return !b || a!.name > b.name;
  }

  /** Places the people for this kind of shot and has the speaker talk. */
  private act(dt: number, t: number): void {
    const { cam, people } = this, put = (p: Person, along: number, side: number, turn: number) => {
      this.at(along, side, 0, p.root.position);
      p.root.rotation.y = Math.atan2(this.s.tx, this.s.tz) + turn;
    };
    people.forEach((p, k) => {
      let turn = 0;
      if (cam === 'over') {
        if ((k === 0) === this.first) put(p, 0, 0, 0); else put(p, FAR.along, FAR.side, Math.PI);
      } else if (cam === 'two') put(p, 0, k ? 0.52 : -0.52, k ? 0.75 : -0.75);
      else if (cam === 'walk') put(p, -3.2 + t * 0.95 - k * 0.35, k % 2 ? 1 : k ? -1 : 0, 0);
      else if (cam === 'crew') put(p, k % 2 ? -0.25 : 0, (k - (people.length - 1) / 2) * 0.88, 0);
      else if (cam === 'desk' && k) put(p, -0.1, k % 2 ? 1.25 : -1.25, k % 2 ? 0.55 : -0.55);
      else { put(p, 0, 0, cam === 'low' ? 0.12 : -0.12); turn = cam === 'low' ? 0.1 : -0.1; }
      p.update(dt, cam === 'walk' ? 'walk' : 'stand', p.name === this.speaker, turn);
    });
    this.at(0, 0, 0, this.focus);
    if (cam === 'walk' && people[0]) this.focus.copy(people[0].root.position);
  }

  /** `still` holds the camera steady for players who asked for less motion. */
  update(real: number, still: boolean): void {
    this.wall += real;
    this.bang = this.boom && this.wall >= BOOM_AT;
    if (this.bang) this.slowed = true;
    const dt = this.slowed ? real * SLOW : real;
    this.t += dt;
    const { cam, camera, look } = this, t = this.t, ct = still ? 1.5 : t, parked = PARKED.includes(cam);
    const speed = parked ? 0 : cam === 'pass' ? 27 : 38, from = cam === 'pass' ? -62 : 0, lead = from + speed * t;
    const staged = PEOPLE_CAMS.includes(cam);
    this.cast.forEach(({ view }, k) => {
      if (staged) {
        const [back, side, turn] = BACKDROP[k] ?? [9 + k * 5, 0, 0];
        this.at(-back, side, 0, view.root.position);
        view.root.rotation.set(-Math.atan(this.s.grade), Math.atan2(this.s.tx, this.s.tz) + turn, 0, 'YXZ');
        view.update({ speed: 0, steer: 0, yawRate: 0, accel: 0, braking: false, boosting: false, dt });
        return;
      }
      const [back, side] = (SPOTS[cam] ?? ROLLING)[k] ?? [k * 8, 0], drift = parked ? 0 : Math.sin(t * 0.7 + k * 2) * 0.35;
      this.at(lead - back, side + drift, 0, view.root.position);
      view.root.rotation.set(-Math.atan(this.s.grade), Math.atan2(this.s.tx, this.s.tz), 0, 'YXZ');
      view.update({ speed, steer: 0, yawRate: 0, accel: 0, braking: false, boosting: cam === 'pass' && t > 2.1, dt });
    });
    this.at(lead, (SPOTS[cam] ?? ROLLING)[0]![1], 0, this.focus);
    if (staged) this.act(dt, t);
    if (this.bang) {
      this.boom = false;
      const star = this.cast[0];
      if (star) this.bangAt.copy(star.view.root.position); else this.at(t * 9 + 30, 6, 0, this.bangAt);
      this.at(lead, 0, 0, look);
      this.bangPush.set(this.s.tx, 0, this.s.tz).multiplyScalar(star ? speed : 0);
    }
    const p = camera.position;
    let fov = 40;
    if (cam === 'place') {
      this.at(ct * 9, Math.sin(ct * 0.2) * 3, 5.5 - Math.min(2.4, ct * 0.35), p);
      this.at(ct * 9 + 46, 0, 5.5, look);
      this.focus.copy(p);
      fov = 58;
    } else if (cam === 'grid') {
      this.at(9 - ct * 2.1, 0.4, 1.25, p);
      this.at(-9 - ct * 2.1, -0.6, 0.5, look);
      fov = 50;
    } else if (cam === 'orbit') {
      const a = 0.55 + ct * 0.13;
      this.at(Math.cos(a) * 7.2, Math.sin(a) * 6.4, 1.25, p);
      this.at(0, 0, 0.35, look);
    } else if (cam === 'face') {
      this.at(8.6, -2.4 + ct * 0.6, 1.1, p);
      this.at(0, -0.4 + ct * 0.1, 0.3, look);
      fov = 44;
    } else if (cam === 'front') {
      this.at(lead + 8.5 + ct * 0.25, 2.6 - ct * 0.25, 0.95, p);
      this.at(lead - 3, 0, 0.4, look);
    } else if (cam === 'side') {
      this.at(lead + 3.4 - ct * 0.5, 5.4, 1.05, p);
      this.at(lead + 0.2, -1.5, 0.4, look);
      fov = 46;
    } else if (cam === 'chase') {
      this.at(lead - 11 + ct * 0.4, 5 - ct * 0.4, 2.3, p);
      this.at(lead + 6, 0, 0.3, look);
      fov = 48;
    } else if (cam === 'talk') {
      this.at(2.15 - ct * 0.05, 0.6, 1.56, p);
      this.at(0, -0.14, 1.46, look);
      fov = 34;
    } else if (cam === 'low') {
      this.at(3 - ct * 0.07, -0.85 + ct * 0.05, 0.78, p);
      this.at(0, 0.05, 1.28, look);
      fov = 42;
    } else if (cam === 'two') {
      this.at(3.7 - ct * 0.08, 0.25 - ct * 0.05, 1.5, p);
      this.at(0, 0, 1.3, look);
      fov = 36;
    } else if (cam === 'over') {
      if (this.first) { this.at(FAR.along + 1.35, 1.12, 1.62, p); this.at(0, 0.2 + ct * 0.012, 1.46, look); } else { this.at(-1.35, -0.97, 1.62, p); this.at(FAR.along, FAR.side - 0.2 - ct * 0.012, 1.46, look); }
      fov = 32;
    } else if (cam === 'walk') {
      this.at(-3.2 + t * 0.95 + 3.5 - ct * 0.12, 0.7, 1.15, p);
      this.at(-3.2 + t * 0.95, 0, 1.2, look);
      fov = 40;
    } else if (cam === 'crew') {
      this.at(6.1 - ct * 0.14, 0.7 - ct * 0.08, 1.25, p);
      this.at(0, 0, 0.98, look);
      fov = 44;
    } else if (cam === 'desk') {
      this.at(4.9 - ct * 0.18, -1 + ct * 0.1, 1.5, p);
      this.at(0, 0, 1.03, look);
    } else {
      this.at(4, 6.6, 0.75, p);
      this.at(lead + 1, 0, 0.5, look);
      fov = 34;
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
}
