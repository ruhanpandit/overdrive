import { Color, Group, type Object3D, type PerspectiveCamera, Quaternion, type Scene, Vector3, Euler } from 'three';
import type { Heard } from '../../audio/scene';
import type { CarId } from '../../data/cars';
import { GESTURES, ORDERS, POSES, type Act, type Face, type Gesture, type Grip, type Hand, type Happening, HANDS, type Place, type Pose, type Stage, kindOfSubject } from '../../data/film/lang';
import type { ThemeId } from '../../data/tracks';
import { emptySample, sampleAt, type Track } from '../../sim/track';
import type { CarView } from '../carView';
import { Blast } from '../fx/blast';
import type { Particles } from '../fx/particles';
import type { Theme } from '../palette';
import type { SurfaceMaterial } from '../surface';
import type { Lights } from './lights';
import { yourLook } from './looks';
import { Person, type Aim } from './person';
import { buildProp, heldOf, kindOf } from './props';
import type { Picture } from './screens';
import { buildSet, free, HIGH, type Room, type StageSet } from './sets';
import { Tween } from './tween';

/** Named places as parts of a lap, and metres to the right of the road for a driver. */
const SPOTS: Record<string, Partial<Record<ThemeId, number>> & { any: number; off?: number }> = {
  nine: { any: 0.687, city: 0.668, orbit: 0.669 }, grid: { any: 0.994 }, line: { any: 0.004 }, quay: { any: 0.035 }, bridge: { any: 0.245 }, infield: { any: 0.03, off: -21 }, straight: { any: 0.12 }, far: { any: 0.43 }, back: { any: 0.74 },
};
const DEG = Math.PI / 180, STRIDE = 1.05;
const v = new Vector3(), w = new Vector3(), q = new Quaternion(), e = new Euler(), UP = new Vector3(0, 1, 0);

/** The picture as a whole, for the last pass over it. */
export interface Look { focus: number; blur: number; black: number; white: number; grain: number; green: number; tear: number; grey: number }
/** What a take can ask for that is not in the picture. */
export interface Ears { sound(name: string): void; music(name: string | null, level: number | null): void }
export interface Stagehand {
  scene: Scene; camera: PerspectiveCamera; track: Track; themeId: ThemeId; theme: Theme; surface: SurfaceMaterial; lights: Lights; smoke: Particles; sparks: Particles;
  car(name: string): CarView;
}
interface Ride { car: string | null; person: { name: string; side: number | 'head' | 'back' | 'pocket' } | null }
interface Someone { person: Person; at: Tween; turn: Tween; lift: Tween; ride: string | null; talk: Tween; walk: { t: number; end: number; way: number; then: number | null; from: number } | null; last: Vector3; mute: boolean }
interface Thing { root: Group; inner: Group; run: ((k: number, t: number) => void)[]; kind: string; at: Tween; turn: Tween; rot: Tween; k: Tween; scale: Tween; arc: number; ride: Ride }
interface Motor { view: CarView; at: Tween; turn: Tween; y: Tween; steer: Tween; rev: Tween; lights: Tween; spin: Tween; last: Vector3; speed: number; gone: boolean; heard: Heard & { last: number } }

const nums = (s: string): number[] => s.split(',').map(Number);

/** Plays the directions of one take after another. The same moment always looks the same, however it was reached. */
export class Director {
  private stage: Stage | null = null;
  private done = 0;
  private t = 0;
  private start = 0;
  private off = 0;
  private drive = 0;
  private set: StageSet | null = null;
  private readonly sets = new Map<Room, StageSet>();
  private readonly people = new Map<string, Someone>();
  private readonly troupe = new Map<string, Person>();
  private readonly things = new Map<string, Thing>();
  private readonly store = new Map<string, Thing>();
  private readonly cars = new Map<string, Motor>();
  private readonly blasts: Blast[] = [];
  private nextBlast = 0;
  private readonly s = emptySample();
  // The camera.
  private readonly eye = new Tween(0, 1.5, 3);
  private readonly aimed = new Tween(0, 1.2, 0);
  private target: Aim | null = null;
  private was: Aim | null = null;
  private readonly turnTo = new Tween(1);
  private readonly fov = new Tween(40);
  private readonly roll = new Tween(0);
  private readonly blur = new Tween(0);
  private readonly shake = new Tween(0);
  private readonly hand = new Tween(0);
  private focusOn: Aim | number | null = null;
  private readonly fx: Record<string, Tween> = Object.fromEntries(['black', 'white', 'grain', 'green', 'tear', 'grey', 'speed'].map((x) => [x, new Tween(0)]));
  private burst: number[] = [0, 0, 0];
  private size = 1;
  private frozen: number | null = null;
  /** Middle of the action, for shadows. */
  readonly focus = new Vector3();
  readonly look: Look = { focus: 3, blur: 0, black: 0, white: 0, grain: 0, green: 0, tear: 0, grey: 0 };
  episode = 0;

  constructor(private readonly on: Stagehand, private readonly ears: Ears) {}

  get indoors(): boolean { return !!this.set; }
  /** A room hides the world outside it. */
  get place(): Place { return this.stage?.take.set ?? 'road'; }

  begin(stage: Stage, t: number): void {
    this.stage = stage;
    this.done = 0;
    this.t = t;
    const { take } = stage, { track, themeId, lights, theme } = this.on, room = take.set === 'road' ? null : take.set;
    this.people.forEach((p) => { p.person.root.visible = false; }); this.people.clear();
    this.things.forEach((p) => { p.root.visible = false; }); this.things.clear();
    this.cars.forEach((c) => { c.view.root.visible = false; }); this.cars.clear();
    this.blasts.forEach((b) => b.clear());
    this.on.smoke.clear(); this.on.sparks.clear();
    if (room && !this.sets.has(room)) { const set = buildSet(room, this.on.surface); this.sets.set(room, set); this.on.scene.add(set.root); }
    this.sets.forEach((x, name) => { x.root.visible = name === room; });
    this.set = room ? this.sets.get(room)! : null;
    const screen = this.set?.root.getObjectByName('screen');
    if (screen) screen.visible = false;
    if (this.set?.screens) { this.set.screens.show = room === 'empty' ? 'dark' : 'mixed'; this.set.screens.odd = null; this.set.screens.k = 0; }
    const spot = SPOTS[take.spot ?? 'straight'] ?? SPOTS.straight!;
    this.start = (spot[themeId] ?? spot.any) * track.n;
    if (!take.spot || ['straight', 'far', 'back'].includes(take.spot)) this.start = this.straight(this.start);
    this.off = spot.off ?? 0;
    this.drive = take.drive ?? 0;
    const bay = !!room && ['garage', 'potting', 'tent', 'cargo'].includes(room);
    for (const [x, to] of [[this.eye, [0, 1.5, 3]], [this.aimed, [0, 1.2, 0]], [this.turnTo, [1]], [this.fov, [40]], [this.roll, [0]], [this.blur, [0]], [this.shake, [0]], [this.hand, [bay ? 0.5 : 0]]] as const) { x.set(stage.from, [...to]); x.linear = false; }
    this.target = this.was = null; this.focusOn = null; this.frozen = null; this.size = 1; this.burst = [0, 0.5, 0];
    for (const x of Object.values(this.fx)) x.set(0, [0]);
    this.fx.speed!.set(0, [1]);
    if (take.grade) { this.fx.grain!.set(0, [take.grade === 'last' ? 0.85 : 0.4]); this.fx.green!.set(0, [take.grade === 'last' ? 0.45 : 0]); this.fx.grey!.set(0, [take.grade === 'last' ? 0.35 : 0.15]); }
    lights.begin(take.set, take.light, theme, theme.exposure ?? 1);
    this.catchUp(true);
    // Twice, so that everybody who looks at or holds something finds it where it is.
    this.pose(0, false); this.pose(0, false);
  }

  private straight(near: number): number {
    const { n, samples } = this.on.track, reach = Math.round(n * 0.1);
    let best = 0, least = Infinity;
    for (let i = Math.round(near) - reach; i < near + reach; i += 6) {
      let bend = 0;
      for (let k = -14; k < 60; k += 5) bend = Math.max(bend, Math.abs(samples[(i + k + n * 2) % n]!.k));
      if (bend < least) { least = bend; best = (i + n) % n; }
    }
    return best;
  }

  /** From a place in the shot to one in the world. On the road, the shot follows the road. */
  private readonly put = (x: number, y: number, z: number, out: Vector3): Vector3 => {
    if (this.set) return out.set(x, HIGH + y, z);
    const { track } = this.on;
    sampleAt(track, this.start + (z + this.drive * (this.now - (this.stage?.from ?? 0))) / track.ds, this.s);
    const side = this.off - x;
    return out.set(this.s.x - this.s.tz * side, this.s.y + y, this.s.z + this.s.tx * side);
  };
  /** Turned this way at the last place `put` was asked about. */
  private heading(deg: number): number { return (this.set ? 0 : Math.atan2(this.s.tx, this.s.tz)) + deg * DEG; }
  private readonly way = (d: Vector3): Vector3 => { if (!this.set) { this.put(0, 0, 0, w); d.applyAxisAngle(UP, this.heading(0)); } return d; };
  private get now(): number { return this.frozen === null ? this.t : Math.min(this.t, this.frozen); }

  /** Something to look at, reach for or point the camera at. */
  private aim(ref: string): Aim {
    const p = nums(ref.replace(/^\^/, ''));
    if (p.length === 3 && p.every((x) => !Number.isNaN(x))) return (out) => { this.put(p[0]!, p[1]!, p[2]!, out); return true; };
    if (ref === 'cam') return (out) => { out.copy(this.on.camera.position); return true; };
    const [name, part] = ref.replace(/^[#@]/, '').split('.') as [string, string?];
    if (ref[0] === '#') return (out) => { const x = this.things.get(name); if (!x) return false; out.copy(x.root.position); return true; };
    if (ref[0] === '@') return (out) => {
      const c = this.cars.get(name);
      if (!c) return false;
      const [x, y, z] = part ? ({ door: [0.95, 0.75, 0.1], roof: [0, 1.2, -0.2], nose: [0, 0.5, 2.1], tail: [0, 0.5, -2.1], wheel: [0.95, 0.35, 1.3], hood: [0, 0.85, 1.2] } as Record<string, number[]>)[part] ?? [0, 0.6, 0] : [0, 0.6, 0];
      c.view.root.updateWorldMatrix(true, false);
      c.view.root.localToWorld(out.set(x!, y!, z!));
      return true;
    };
    return (out) => {
      const o = this.people.get(name);
      if (!o) return false;
      if (part === 'r' || part === 'l') o.person.handAt(part === 'r' ? -1 : 1, out);
      else if (part === 'chest') o.person.torso.localToWorld(out.set(0, 0.35, 0.16));
      else if (part === 'back') o.person.torso.localToWorld(out.set(0, 0.35, -0.16));
      else if (part === 'shoulder') o.person.torso.localToWorld(out.set(0.2, 0.62, 0));
      else if (part === 'shoulderR') o.person.torso.localToWorld(out.set(-0.2, 0.62, 0));
      else if (part === 'elbow') o.person.torso.localToWorld(out.set(0.28, 0.28, 0.02));
      else if (part === 'feet') out.copy(o.person.root.position);
      else o.person.headAt(out);
      return true;
    };
  }

  /** Does everything that is due by now. Nothing that has already passed makes a noise. */
  private catchUp(quiet: boolean): void {
    const { events } = this.stage!;
    for (; this.done < events.length && events[this.done]!.t <= this.t + 1e-6; this.done++) this.perform(events[this.done]!, quiet && events[this.done]!.t < this.t - 0.05);
  }

  private perform(h: Happening, late: boolean): void {
    const { t, who, acts } = h, d = h.dur, kind = kindOfSubject(who), name = who.replace(/^[#@]/, '');
    if (kind === 'person') this.direct(name, t, d, acts);
    else if (kind === 'prop') this.dress(name, t, d, acts);
    else if (kind === 'car') this.steer(name, t, d, acts, late);
    else for (const { verb, arg } of acts) {
      if (kind === 'cam') this.film(t, d ?? 0, verb, arg);
      else if (kind === 'light') { if (verb === 'is') this.on.lights.to(t, arg, d ?? 0); else if (verb === 'dim') this.on.lights.level(t, Number(arg), d ?? 0); else this.on.lights.place(t, verb === 'lamp' ? 0 : 1, nums(arg), d ?? 0); }
      // Music is a state, so it has to be right after a skip as well.
      else if (kind === 'music') this.ears.music(verb === 'play' ? arg : null, verb === 'level' ? Number(arg) : null);
      else if (kind === 'sfx') { if (!late) this.ears.sound(verb); }
      else if (kind === 'text') break; // Written over the picture by the screen itself.
      else if (verb === 'at') this.burst = nums(arg); else if (verb === 'size') this.size = Number(arg); else if (verb === 'freeze') this.frozen = arg === '1' ? t : null;
      else if (arg) this.fx[verb]?.set(t, [Number(arg)], d ?? 0);
      else if (!late || t > this.t - 1) this.effect(verb, d ?? 1);
    }
  }

  private someone(name: string): Someone {
    let o = this.people.get(name);
    if (o) return o;
    const look = name === 'You' ? yourLook(this.episode) : name;
    let person = this.troupe.get(look);
    if (!person) { person = new Person(look, this.on.surface); this.on.scene.add(person.root); this.troupe.set(look, person); }
    person.reset();
    person.root.visible = true;
    o = { person, at: new Tween(0, 0), turn: new Tween(0), lift: new Tween(0), ride: null, talk: new Tween(0), walk: null, last: new Vector3(NaN), mute: false };
    this.people.set(name, o);
    return o;
  }

  private direct(name: string, t: number, d: number | null, acts: Act[]): void {
    const o = this.someone(name), { person: p } = o, soon = (x: number) => d ?? x;
    for (const { verb, arg } of acts) {
      if (!arg) {
        if ((POSES as readonly string[]).includes(verb)) p.pose(t, verb as Pose, t <= this.stage!.from ? 0 : soon(0.6));
        else if (verb in GESTURES) p.gesture(t, verb as Gesture, d);
        else if (verb === 'mute') o.mute = true;
        else if (verb === 'drop' || verb === 'dropl') this.empty(name, verb === 'drop' ? -1 : 1);
        continue;
      }
      const a = nums(arg);
      switch (verb) {
        case 'at': o.at.set(t, [a[0]!, a[1]!]); o.turn.set(t, [a[2] ?? 0]); o.lift.set(t, [a[3] ?? 0]); o.walk = null; o.last.setX(NaN); break;
        case 'go': case 'move': {
          const [x, z] = o.at.value(t) as [number, number], far = Math.hypot(a[0]! - x, a[1]! - z), dur = Math.max(0.2, d ?? far / STRIDE), before = o.turn.one(t);
          o.at.linear = verb === 'go';
          o.at.set(t, [a[0]!, a[1]!], dur);
          if (verb === 'go') o.walk = { t, end: t + dur, way: Math.atan2(a[0]! - x, a[1]! - z) / DEG, then: a[2] ?? null, from: before };
          else if (a[2] !== undefined) o.turn.set(t, [a[2]], dur);
          break;
        }
        case 'on': o.ride = arg.replace('@', ''); break;
        case 'turn': o.walk = null; o.turn.set(t, [a[0]!], soon(0.7)); break;
        case 'lift': o.lift.set(t, [a[0]!], soon(0.6)); break;
        case 'vis': p.root.visible = arg !== '0'; break;
        case 'talk': o.talk.set(t, [a[0]!]); break;
        case 'face': p.feel(t, arg as Face, t <= this.stage!.from ? 0 : soon(0.35)); break;
        case 'look': p.watch(t, a.length === 2 && !Number.isNaN(a[0]) ? [a[0]!, a[1]!] : arg === '0' ? [0, 0] : this.aim(arg), t <= this.stage!.from ? 0 : soon(0.45)); break;
        case 'eyes': p.peek(t, a[0]!, a[1] ?? 0, soon(0.15)); break;
        case 'r': case 'l': case 'both':
          for (const s of verb === 'both' ? [-1, 1] : [verb === 'r' ? -1 : 1]) p.reach(t, s, (HANDS as readonly string[]).includes(arg) ? arg as Hand : a.length === 3 && arg[0] !== '^' ? a as [number, number, number] : this.aim(arg), t <= this.stage!.from ? 0 : soon(0.5));
          break;
        case 'hold': case 'holdl': {
          const s = verb === 'hold' ? -1 : 1, x = this.thing(arg);
          x.ride = { car: null, person: { name, side: s } };
          p.grip(t, s, 'grip');
          break;
        }
        case 'grip': p.grip(t, -1, arg as Grip); break;
        case 'gripl': p.grip(t, 1, arg as Grip); break;
        case 'wear': case 'off': arg.split(',').forEach((x) => p.wear(x, verb === 'wear')); break;
        case 'mood': p.mood = arg === '0' ? '' : arg; break;
      }
    }
  }
  private empty(name: string, side: number): void {
    this.things.forEach((x, id) => { const r = x.ride.person; if (r?.name === name && r.side === side) { x.root.visible = false; this.things.delete(id); } });
    this.people.get(name)?.person.grip(this.t, side, 'loose');
  }

  private thing(id: string): Thing {
    let x = this.things.get(id);
    if (x) return x;
    x = this.store.get(id);
    if (!x) {
      const root = new Group(), inner = buildProp(id, id.split('_').slice(1).join('_'), this.on.surface), run: Thing['run'] = [];
      inner.traverse((o) => run.push(...((o.userData.run as Thing['run'] | undefined) ?? [])));
      root.add(inner);
      root.rotation.order = 'YXZ';
      this.on.scene.add(root);
      x = { root, inner, run, kind: kindOf(id), at: new Tween(0, 0, 0), turn: new Tween(0), rot: new Tween(0, 0, 0), k: new Tween(0), scale: new Tween(1), arc: 0, ride: { car: null, person: null } };
      this.store.set(id, x);
    }
    x.at.set(0, [0, 0, 0]); x.turn.set(0, [0]); x.rot.set(0, [0, 0, 0]); x.k.set(0, [0]); x.scale.set(0, [1]);
    x.arc = 0; x.ride = { car: null, person: null }; x.root.visible = true;
    this.things.set(id, x);
    return x;
  }

  private dress(id: string, t: number, d: number | null, acts: Act[]): void {
    const pictures = this.set?.screens;
    if ((id === 'screens' || id === 'screen') && pictures) {
      const screen = this.set!.root.getObjectByName('screen');
      for (const { verb, arg } of acts) {
        if (verb === 'say') { const [show, odd] = arg.split(','); pictures.show = show as Picture; pictures.odd = (odd as Picture) ?? null; if (screen) screen.visible = true; }
        if (verb === 'k') this.picture.set(t, [Number(arg)], d ?? 0);
        if (verb === 'vis' && screen) screen.visible = arg !== '0';
      }
      return;
    }
    const x = this.thing(id);
    for (const { verb, arg } of acts) {
      const a = nums(arg);
      switch (verb) {
        case 'at': x.ride = { car: null, person: null }; x.at.set(t, a.slice(0, 3)); x.turn.set(t, [a[3] ?? 0]); x.arc = 0; break;
        case 'go': {
          // Leaves from wherever it is, also out of somebody's hand.
          if (x.ride.person || x.ride.car) { const from = this.unput(x.root.position); x.ride = { car: null, person: null }; x.at.set(t, from); x.turn.set(t, [a[3] ?? 0]); }
          x.at.linear = !!x.arc;
          x.at.set(t, a.slice(0, 3), d ?? 0.6);
          if (a[3] !== undefined) x.turn.set(t, [a[3]], d ?? 0.6);
          break;
        }
        case 'arc': x.arc = a[0]!; break;
        case 'on': if (arg[0] === '@') x.ride = { car: arg.slice(1), person: null }; else { const [name, part] = arg.split('.') as [string, string]; x.ride = { car: null, person: { name, side: part === 'l' ? 1 : part === 'head' || part === 'back' || part === 'pocket' ? part : -1 } }; } break;
        case 'rot': x.rot.set(t, a, d ?? 0); break;
        case 'k': x.k.set(t, [a[0]!], d ?? 0); break;
        case 'scale': x.scale.set(t, [a[0]!], d ?? 0); break;
        case 'vis': x.root.visible = arg !== '0'; break;
      }
    }
  }
  private readonly picture = new Tween(0);
  /** The other way round from `put`, near the middle of the shot. */
  private unput(p: Vector3): number[] {
    if (this.set) return [p.x, p.y - HIGH, p.z];
    this.put(0, 0, 0, w);
    const dx = p.x - w.x, dz = p.z - w.z, { tx, tz } = this.s;
    return [dx * tz - dz * tx, p.y - w.y, dx * tx + dz * tz];
  }

  private steer(name: string, t: number, d: number | null, acts: Act[], late: boolean): void {
    let c = this.cars.get(name);
    if (!c) {
      const view = this.on.car(name);
      view.root.visible = true;
      view.setHalo(true);
      c = { view, at: new Tween(0, 0), turn: new Tween(0), y: new Tween(0), steer: new Tween(0), rev: new Tween(0), lights: new Tween(1), spin: new Tween(0), last: new Vector3(NaN), speed: 0, gone: false, heard: { speed: 0, distance: 10, closing: 0, pan: 0, boost: false, last: NaN } };
      this.cars.set(name, c);
    }
    for (const { verb, arg } of acts) {
      const a = nums(arg);
      switch (verb) {
        case 'at': c.at.set(t, a.slice(0, 2)); c.turn.set(t, [a[2] ?? 0]); c.last.setX(NaN); break;
        case 'go': c.at.set(t, a.slice(0, 2), d ?? 2); if (a[2] !== undefined) c.turn.set(t, [a[2]], d ?? 2); break;
        case 'y': c.y.set(t, [a[0]!], d ?? 0); break;
        case 'steer': c.steer.set(t, [a[0]!], d ?? 0.3); break;
        case 'spin': c.spin.set(t, [a[0]!], d ?? 0); break;
        case 'rev': c.rev.set(t, [a[0]!], d ?? 0.3); break;
        case 'lights': c.lights.set(t, [a[0]!], d ?? 0); break;
        case 'vis': c.gone = arg === '0'; break;
        case 'boom': c.gone = true; if (!late) this.ears.sound('boom'); this.explode(this.world(c, v), 1.5); break;
        case 'flare': if (!late) this.ears.sound('bang'); this.explode(this.world(c, v), 0.8); break;
      }
    }
  }
  private world(c: Motor, out: Vector3): Vector3 { const [x, z] = c.at.value(this.t) as [number, number]; return this.put(x, 0.3, z, out); }

  private explode(at: Vector3, size: number): void {
    const b = this.blasts[this.nextBlast] ?? (this.blasts[this.nextBlast] = new Blast(this.on.scene, this.on.surface));
    this.nextBlast = (this.nextBlast + 1) % 3;
    b.fire(at, w.set(0, 0, 0), this.on.sparks, this.on.smoke, size);
  }
  private effect(what: string, d: number): void {
    const { smoke, sparks } = this.on, r = () => Math.random() - 0.5, [x, y, z] = this.burst as [number, number, number], p = this.put(x, y, z, new Vector3()), k = this.size;
    const puff = (n: number, spread: number, up: number, size: number, life: number, alpha: number, color: number) => { const c = new Color(color); for (let i = 0; i < n; i++) smoke.emit(p.x + r() * spread, p.y + r() * spread * 0.4, p.z + r() * spread, r() * spread, up * (0.4 + Math.random()), r() * spread, size * (0.7 + Math.random() * 0.6), life * (0.7 + Math.random() * 0.6), alpha, c); };
    if (what === 'boom' || what === 'firework') this.explode(p, k * (what === 'boom' ? 1.5 : 2.4));
    else if (what === 'dust') puff(16, 0.5 * k, 0.3, 0.35 * k, 1.4 * d, 0.3, 0x9a8f86); else if (what === 'smoke') puff(12, 0.35 * k, 1, 0.6 * k, 2 * d, 0.4, 0x4a4650); else if (what === 'steam') puff(8, 0.12 * k, 0.5, 0.18 * k, 1.6 * d, 0.18, 0xd8d4e8);
    else if (what === 'snow') puff(26, 1.4 * k, 0.6, 0.2 * k, 1.8 * d, 0.6, 0xf4f8ff); else if (what === 'splash') puff(14, 0.4 * k, 1.4, 0.16 * k, 0.8 * d, 0.4, 0xbfe0ff);
    else if (what === 'sparks') { const c = new Color(0xffb43c).multiplyScalar(5); for (let i = 0; i < 30 * k; i++) sparks.emit(p.x, p.y, p.z, r() * 7, 1 + Math.random() * 4, r() * 7, 0.03 + Math.random() * 0.05, 0.3 + Math.random() * 0.5, 1, c); }
  }

  private film(t: number, d: number, verb: string, arg: string): void {
    const a = nums(arg);
    switch (verb) {
      case 'at': this.eye.set(t, a, d); break;
      case 'to': {
        // From one thing to another: the two are mixed, wherever each of them goes.
        this.was = this.target ? this.mixed(t) : null;
        this.target = this.aim(arg);
        if (this.was && d) { this.turnTo.set(t, [0]); this.turnTo.set(t, [1], d); } else this.turnTo.set(t, [1]);
        break;
      }
      case 'f': this.fov.set(t, a, d); break;
      case 'roll': this.roll.set(t, a, d); break;
      case 'blur': this.blur.set(t, a, d); break;
      case 'shake': this.shake.set(t, a, d); break;
      case 'hand': this.hand.set(t, a, d); break;
      case 'ease': this.eye.linear = this.turnTo.linear = this.fov.linear = arg === 'none'; break;
      case 'focus': this.focusOn = a.length === 1 && !Number.isNaN(a[0]) ? a[0]! : this.aim(arg); break;
    }
  }
  private mixed(t: number): Aim {
    if (this.turnTo.part(t) >= 1 || !this.was) return this.target!;
    const from = this.unput(this.lookAt(t, new Vector3())) as [number, number, number];
    return (out) => { this.put(...from, out); return true; };
  }
  private lookAt(t: number, out: Vector3): Vector3 {
    if (!this.target) { const [x, y, z] = this.aimed.value(t) as [number, number, number]; return this.put(x, y, z, out); }
    if (!this.target(out)) this.put(0, 1.2, 0, out);
    const k = this.turnTo.one(t);
    if (k < 1 && this.was?.(w)) out.lerp(w, 1 - k);
    return out;
  }

  /** `voice` says who is speaking, and how loudly, at this moment. */
  update(t: number, dt: number, still: boolean, voice: { who: string; loud: number }): void {
    if (!this.stage) return;
    this.t = t;
    this.voice = voice;
    this.catchUp(false);
    const pace = this.fx.speed!.one(t);
    for (const b of this.blasts) b.update(this.frozen === null ? dt * pace : 0);
    this.pose(this.frozen === null ? dt : 0, still);
  }
  private voice = { who: '', loud: 0 };

  private pose(dt: number, still: boolean): void {
    const t = this.now, { camera, lights } = this.on;
    this.focus.set(0, 0, 0);
    let count = 0;
    for (const c of this.cars.values()) {
      const [x, z] = c.at.value(t) as [number, number], { root } = c.view, y = c.y.one(t);
      this.put(x, y, z, root.position);
      root.rotation.set(this.set ? 0 : -Math.atan(this.s.grade), this.heading(c.turn.one(t) + c.spin.one(t)), 0, 'YXZ');
      root.visible = !c.gone;
      if (!this.set) { this.focus.add(root.position); count++; }
      const step = Number.isNaN(c.last.x) || !dt ? 0 : v.copy(root.position).sub(c.last).length() / dt;
      if (dt) { c.speed = step; c.last.copy(root.position); }
      c.view.update({ speed: Math.min(90, c.speed), steer: c.steer.one(t), yawRate: 0, accel: 0, braking: false, boosting: false, dt });
      c.view.setHalo(c.lights.one(t) > 0.5 && !(this.set && y > 0.3));
    }
    for (const [name, o] of this.people) this.stand(name, o, t, dt);
    for (const o of this.people.values()) { this.focus.add(o.person.root.position); count++; }
    if (count) this.focus.divideScalar(count); else this.put(0, 0, 0, this.focus);
    for (const x of this.things.values()) this.place1(x, t);

    if (this.set) {
      // Nothing goes by outside a car that is parked.
      if (this.stage?.take.drive !== 0) this.set.tick?.(t);
      if (this.set.screens) { this.set.screens.k = this.picture.one(t); this.set.screens.update(t); }
    }

    // The camera, last of all.
    const [ex, ey, ez] = this.eye.value(t) as [number, number, number], hand = still ? 0 : this.hand.one(t), shake = still ? 0 : this.shake.one(t);
    this.put(ex, ey, ez, camera.position);
    const look = this.lookAt(t, new Vector3()), wob = (a: number, b: number) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.4;
    look.x += hand * 0.022 * wob(1.1, 2.3) + shake * 0.05 * wob(31, 47); look.y += hand * 0.016 * wob(1.4, 2.9) + shake * 0.06 * wob(37, 53); camera.position.y += hand * 0.01 * wob(0.9, 1.9) + shake * 0.02 * wob(41, 59);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    const roll = this.roll.one(t) * DEG + hand * 0.003 * wob(0.8, 1.7);
    if (roll) camera.rotateZ(roll);
    // Directions are about the picture between the black bars, which cover 11% above it and 24% below.
    camera.fov = 2 * Math.atan(Math.tan(this.fov.one(t) * DEG / 2) / 0.65) / DEG;
    camera.near = this.set ? 0.04 : 0.1;
    camera.setViewOffset(1000 * camera.aspect, 1000, 0, 65, 1000 * camera.aspect, 1000);
    camera.updateMatrixWorld();
    camera.getWorldDirection(w);
    lights.update(t, this.put, this.way, Math.atan2(-w.x, -w.z));
    if (this.set) {
      const at = camera.position, out = !!this.stage?.take.outside;
      for (const wall of this.set.walls) wall.on.visible = out || wall.nx * at.x + wall.nz * at.z > wall.d - 0.02;
    }

    const l = this.look;
    let sharp = look;
    if (typeof this.focusOn === 'function' && this.focusOn(v)) sharp = v;
    camera.getWorldDirection(w);
    l.focus = typeof this.focusOn === 'number' ? this.focusOn : Math.max(0.2, w.dot(new Vector3().subVectors(sharp, camera.position)));
    l.blur = this.blur.one(t);
    for (const x of ['black', 'white', 'grain', 'green', 'tear', 'grey'] as const) l[x] = this.fx[x]!.one(this.t);
  }

  private stand(name: string, o: Someone, t: number, dt: number): void {
    const { person: p } = o, [x, z] = o.at.value(t) as [number, number], lift = o.lift.one(t);
    let turn = o.turn.one(t), speed = 0;
    if (o.walk) {
      const { t: from, end, way, then, from: was } = o.walk, near = (a: number, b: number, k: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * Math.min(1, Math.max(0, k));
      turn = near(was, way, (t - from) / 0.35);
      if (then !== null) turn = near(turn, then, (t - end + 0.1) / 0.45);
      if (t < end) speed = Math.hypot(o.at.goal[0]! - x, o.at.goal[1]! - z) / Math.max(0.05, end - t);
    }
    p.going = speed;
    if (o.ride) {
      const c = this.cars.get(o.ride);
      if (c) { c.view.root.updateWorldMatrix(true, false); c.view.root.localToWorld(p.root.position.set(x, lift, z)); p.root.rotation.set(0, c.view.root.rotation.y + turn * DEG, 0); }
    } else {
      this.put(x, lift, z, p.root.position);
      p.root.rotation.set(0, this.heading(turn), 0);
    }
    const loud = o.mute ? 0 : Math.max(o.talk.one(t), p.speaks === this.voice.who ? this.voice.loud : 0);
    p.update(t, dt, loud);
    void name;
  }

  private place1(x: Thing, t: number): void {
    const { root, ride } = x, [rx, ry, rz] = x.rot.value(t) as [number, number, number], size = x.scale.one(t);
    x.run.forEach((f) => f(x.k.one(t), t));
    root.scale.setScalar(size);
    const holder = ride.person && this.people.get(ride.person.name)?.person;
    if (holder && ride.person) {
      const { side } = ride.person, { rot, off } = heldOf(x.kind);
      let base: Object3D = holder.torso;
      if (side === 'head') { base = holder.head; holder.head.updateWorldMatrix(true, false); holder.head.localToWorld(root.position.set(0, 0.29, 0)); } else if (side === 'back') holder.torso.localToWorld(root.position.set(-0.12, 0.06, -0.15)); else if (side === 'pocket') holder.torso.localToWorld(root.position.set(0.1, 0.36, 0.2)); else holder.handAt(side, root.position);
      base.getWorldQuaternion(q);
      root.quaternion.copy(q).multiply(new Quaternion().setFromEuler(e.set((rx + (typeof side === 'string' ? 0 : rot[0])) * DEG, (ry + (typeof side === 'string' ? 0 : rot[1])) * DEG, (rz + (typeof side === 'string' ? 0 : rot[2])) * DEG, 'YXZ')));
      if (typeof side === 'number') root.position.add(v.set(off[0], off[1], off[2]).applyQuaternion(q));
      if (!holder.root.visible) root.visible = false;
      return;
    }
    const [a, b, c] = x.at.value(t) as [number, number, number];
    const car = ride.car && this.cars.get(ride.car);
    if (car) {
      car.view.root.updateWorldMatrix(true, false);
      car.view.root.localToWorld(root.position.set(a, b, c));
      root.quaternion.copy(car.view.root.quaternion).multiply(new Quaternion().setFromEuler(e.set(rx * DEG, (ry + x.turn.one(t)) * DEG, rz * DEG, 'YXZ')));
      return;
    }
    const k = x.at.part(t);
    this.put(a, b + (x.arc ? 4 * k * (1 - k) * x.arc : 0), c, root.position);
    root.rotation.set(rx * DEG, this.heading(x.turn.one(t) + ry), rz * DEG, 'YXZ');
  }

  /** Shown on the clock over the stage. */
  count(n: number | null): void { this.set?.clock?.(n, n === 0 && Math.sin(this.t * 12) > 0); }

  /** The two nearest cars as heard from the camera. */
  hear(dt: number): Heard[] {
    if (this.place === 'cabin') return [{ speed: 44, distance: 5, closing: 0, pan: 0, boost: false }];
    v.setFromMatrixColumn(this.on.camera.matrixWorld, 0);
    return [...this.cars.values()].slice(0, 2).map((c) => {
      const h = c.heard, far = w.copy(c.view.root.position).sub(this.on.camera.position).length();
      h.closing = dt > 0 && !Number.isNaN(h.last) && Math.abs(h.last - far) < 6 ? (h.last - far) / dt : 0;
      h.last = far;
      h.distance = c.gone ? 400 : far;
      h.speed = c.gone ? 0 : Math.max(c.speed, c.rev.one(this.now) * 40);
      h.pan = far > 0.1 ? w.dot(v) / far : 0;
      return h;
    });
  }
  /** Silent cars are parked with the engine off. */
  engines(): string[] { return [...this.cars.keys()].slice(0, 2); }

  dispose(): void {
    const { surface } = this.on;
    this.troupe.forEach((p) => p.dispose()); this.troupe.clear(); this.people.clear();
    this.store.forEach((x) => free(x.root, surface)); this.store.clear(); this.things.clear();
    this.sets.forEach((x) => { x.screens?.texture.dispose(); free(x.root, surface); }); this.sets.clear();
    this.blasts.forEach((b) => b.dispose()); this.blasts.length = 0;
    this.cars.clear();
    this.stage = this.set = null;
  }
}
export type { CarId };
void ORDERS;
