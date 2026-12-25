import { Vector3, type PerspectiveCamera } from 'three';
import type { Heard } from '../audio/scene';
import type { CarId } from '../data/cars';
import type { Cam } from '../data/scenes';
import { emptySample, sampleAt, type Track } from '../sim/track';
import type { CarView } from './carView';

export interface Actor { name: string; car: CarId; view: CarView }
/** Metres behind the star and to the side for each car in a shot. */
type Spot = [back: number, side: number];
const PARKED: Cam[] = ['grid', 'orbit', 'face'];
const SPOTS: Partial<Record<Cam, Spot[]>> = {
  grid: [[0, -2.6], [5, 2.6], [10, -2.6], [15, 2.6], [20, -2.6], [25, 2.6]],
  face: [[0, -2.2], [0, 2.2]],
  side: [[0, -1.5], [5, -4.8], [-7, -4.6]],
};
const ROLLING: Spot[] = [[0, 0], [8, 3.4], [13, -3.2], [20, 2.8], [26, -2.6], [33, 1]];

/** Films cars on a real track without a race: places them, and moves the camera for one shot at a time. */
export class Cinema {
  private cam: Cam = 'place';
  private cast: Actor[] = [];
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
  begin(cam: Cam, cast: Actor[], take: number): void {
    this.cam = cam;
    this.cast = cast;
    this.t = 0;
    this.heard.length = 0;
    // Line-ups happen on the grid. Everything else looks for a straight piece of road.
    this.start = cam === 'grid' ? this.track.n - 8 : this.straight(((take * 0.31 + 0.12) % 1) * this.track.n);
  }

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

  /** `still` holds the camera steady for players who asked for less motion. */
  update(dt: number, still: boolean): void {
    this.t += dt;
    const { cam, camera, look } = this, t = this.t, ct = still ? 1.5 : t, parked = PARKED.includes(cam);
    const speed = parked ? 0 : cam === 'pass' ? 27 : 38, from = cam === 'pass' ? -62 : 0, lead = from + speed * t;
    this.cast.forEach(({ view }, k) => {
      const [back, side] = (SPOTS[cam] ?? ROLLING)[k] ?? [k * 8, 0], drift = parked ? 0 : Math.sin(t * 0.7 + k * 2) * 0.35;
      this.at(lead - back, side + drift, 0, view.root.position);
      view.root.rotation.set(-Math.atan(this.s.grade), Math.atan2(this.s.tx, this.s.tz), 0, 'YXZ');
      view.update({ speed, steer: 0, yawRate: 0, accel: 0, braking: false, boosting: cam === 'pass' && t > 2.1, dt });
    });
    this.at(lead, (SPOTS[cam] ?? ROLLING)[0]![1], 0, this.focus);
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
