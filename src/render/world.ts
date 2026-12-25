import { Color, DirectionalLight, Group, HemisphereLight, InstancedMesh, Mesh, Scene, Vector3, type Material, type Object3D, type Texture } from 'three';
import type { Heard } from '../audio/scene';
import type { CarId } from '../data/cars';
import { sceneCar, type Prop, type View } from '../data/scenes';
import type { TrackDef } from '../data/tracks';
import { RIVAL_NAMES, type Race, type RaceCar } from '../sim/race';
import { createRng } from '../sim/rng';
import { buildTrack, emptySample, sampleAt, wrapIndex, type Track } from '../sim/track';
import { RaceCamera } from './camera';
import { Cinema, type Actor, type Take } from './cinema';
import { CarView, GhostView, RIVAL_LIVERIES } from './carView';
import { Blast } from './fx/blast';
import { Particles } from './fx/particles';
import { SkidMarks } from './fx/skid';
import { Streaks } from './fx/streaks';
import type { Models } from './models';
import { PALETTE, THEMES, type Theme } from './palette';
import { Person } from './people';
import { buildProp } from './props';
import { buildRoom, disposeRoom, ROOM_LIGHT, type Room } from './sets';
import type { QualityPreset, Renderer } from './renderer';
import { buildScenery } from './scenery';
import { Placer } from './scenery/place';
import { addSky, makeEnvironment } from './sky';
import { surfaceMaterial } from './surface';
import { Ground, groundMaterial } from './terrain';
import { createTrackView } from './trackView';

const SMOKE = new Color(0x8f7fb8).multiplyScalar(0.55), SPARK = new Color(PALETTE.amber).multiplyScalar(5);
const SOOT = new Color(0x1c1822);

export interface GhostPose { x: number; z: number; yaw: number; u: number }
interface Shown { view: CarView; x: number; y: number; z: number; yaw: number; grade: number; lastVf: number; accel: number; smoke: number; hurt: number }

/** Frees everything a scene owns except geometry shared with the model library. */
export function disposeScene(root: Object3D): void {
  root.traverse((o) => {
    const m = o as Mesh;
    if (o instanceof InstancedMesh) o.dispose();
    if (m.geometry && !o.userData.sharedGeometry) m.geometry.dispose();
    const mats = (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) as Material[];
    mats.forEach((x) => x.dispose());
  });
}

/** Everything visible for one track: road, scenery, sky, cars and effects. */
export class World {
  readonly scene = new Scene();
  readonly track: Track;
  readonly camera = new RaceCamera();
  readonly smoke = new Particles(360, { additive: false, gravity: -0.6, drag: 1.1, grow: 2.2 });
  readonly sparks = new Particles(260, { additive: true, gravity: 12, drag: 0.6, grow: -0.5 });
  readonly skid = new SkidMarks();
  readonly streaks = new Streaks();
  private readonly sun: DirectionalLight;
  private readonly theme: Theme;
  private readonly env: { texture: Texture; dispose: () => void };
  private readonly surface = surfaceMaterial();
  private readonly frame: ((t: number) => void)[] = [];
  private readonly s = emptySample();
  private shown: Shown[] = [];
  private ghost: GhostView | null = null;
  private readonly cinema: Cinema;
  private actors: Actor[] = [];
  private people: Person[] = [];
  private readonly props = new Map<string, Group>();
  private readonly rooms = new Map<Room, Group>();
  private room: Room | null = null;
  private blast: Blast | null = null;
  private readonly hemi: HemisphereLight;
  private time = 0;

  constructor(readonly def: TrackDef, private readonly models: Models, renderer: Renderer, emblem: Texture | null) {
    const t = (this.theme = THEMES[def.theme]), q = renderer.preset;
    this.track = buildTrack(def.points);
    this.cinema = new Cinema(this.track, def.theme, this.camera.camera);
    addSky(this.scene, t);
    this.env = makeEnvironment(renderer.gl, t, t.panels);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = t.env;
    this.hemi = new HemisphereLight(t.hemi.sky, t.hemi.ground, t.hemi.intensity);
    this.scene.add(this.hemi);
    this.sun = new DirectionalLight(t.sun.color, t.sun.intensity);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -42;
    cam.right = cam.top = 42;
    cam.near = 1;
    cam.far = 260;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);

    const ground = new Ground(this.track, t);
    if (t.floor !== 'void') {
      const [cell, margin] = t.relief ? [13, 900] : t.floor === 'clouds' ? [24, 1500] : [16, 700];
      const floor = new Mesh(ground.mesh(cell, margin), groundMaterial(t));
      floor.receiveShadow = t.floor !== 'clouds';
      this.scene.add(floor);
    }
    this.scene.add(createTrackView({ track: this.track, theme: def.theme, colors: t, surface: this.surface, emblem }));
    const placer = new Placer(this.track, ground, createRng(def.id.length * 977 + 5));
    this.scene.add(buildScenery(def.theme, { placer, colors: t, surface: this.surface, density: q.density, models, emblem, onFrame: (f) => this.frame.push(f) }));
    this.scene.add(this.skid.mesh, this.smoke.points, this.sparks.points, this.streaks.lines);
    this.applyQuality(q);
  }

  applyQuality(q: QualityPreset): void {
    this.sun.castShadow = q.shadow > 0;
    if (q.shadow && this.sun.shadow.mapSize.x !== q.shadow) {
      this.sun.shadow.mapSize.set(q.shadow, q.shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.camera.camera.far = q.far;
    this.camera.camera.updateProjectionMatrix();
  }

  setRace(race: Race, ghostCar: CarId | null): void {
    this.clearCars();
    this.smoke.clear();
    this.sparks.clear();
    this.skid.clear();
    this.shown = race.cars.map((r) => {
      const view = new CarView(this.models, r.def.id, r.isPlayer ? undefined : RIVAL_LIVERIES[RIVAL_NAMES.indexOf(r.name)]).addTo(this.scene);
      return { view, x: r.car.x, y: 0, z: r.car.z, yaw: r.car.yaw, grade: 0, lastVf: 0, accel: 0, smoke: 0, hurt: 0 };
    });
    if (ghostCar) {
      this.ghost = new GhostView(this.models, ghostCar);
      this.scene.add(this.ghost.root);
    }
    this.camera.snap();
  }

  setGhost(car: CarId): void {
    this.ghost?.dispose();
    this.ghost = new GhostView(this.models, car);
    this.ghost.root.visible = false;
    this.scene.add(this.ghost.root);
  }

  clearCars(): void {
    this.shown.forEach((s) => s.view.dispose());
    this.shown = [];
    this.actors.forEach((a) => a.view.dispose());
    this.actors = [];
    this.people.forEach((p) => p.dispose());
    this.people = [];
    this.rooms.forEach((r) => disposeRoom(r, this.surface));
    this.rooms.clear();
    this.props.forEach((g) => disposeRoom(g, this.surface));
    this.props.clear();
    this.blast?.dispose();
    this.blast = null;
    this.light(null, false);
    this.ghost?.dispose();
    this.ghost = null;
  }

  /** Places cars between the last two sim states, then updates effects and the camera. */
  update(race: Race, alpha: number, dt: number, opts: { lookBack: boolean; streaks: boolean; ghost: GhostPose | null }): void {
    this.time += dt;
    const n = this.track.n;
    for (let i = 0; i < race.cars.length; i++) {
      const r = race.cars[i]!, v = this.shown[i]!, c = r.car;
      if (r.gone) {
        if (v.view.root.visible) {
          v.view.root.visible = false;
          for (let k = 0; k < 26; k++) {
            this.sparks.emit(v.x, v.y + 0.7, v.z, (Math.random() - 0.5) * 16, 2 + Math.random() * 8, (Math.random() - 0.5) * 16, 0.12 + Math.random() * 0.14, 0.4 + Math.random() * 0.5, 1, SPARK);
            this.smoke.emit(v.x + Math.random() * 2 - 1, v.y + 0.6, v.z + Math.random() * 3 - 1.5, (Math.random() - 0.5) * 3, 0.8 + Math.random() * 1.6, (Math.random() - 0.5) * 3, 0.9 + Math.random() * 0.6, 0.8 + Math.random() * 0.7, 0.35, SMOKE);
          }
        }
        continue;
      }
      v.x = r.px + (c.x - r.px) * alpha;
      v.z = r.pz + (c.z - r.pz) * alpha;
      const dy = Math.atan2(Math.sin(c.yaw - r.pyaw), Math.cos(c.yaw - r.pyaw));
      v.yaw = r.pyaw + dy * alpha;
      let du = c.u - r.pu;
      if (du > n / 2) du -= n; else if (du < -n / 2) du += n;
      sampleAt(this.track, r.pu + du * alpha, this.s);
      v.y = this.s.y;
      v.grade = this.s.grade * (Math.sin(v.yaw) * this.s.tx + Math.cos(v.yaw) * this.s.tz);
      const root = v.view.root;
      root.position.set(v.x, v.y, v.z);
      root.rotation.set(-Math.atan(v.grade), v.yaw, 0, 'YXZ');
      if (dt > 0) {
        v.accel += ((c.vf - v.lastVf) / dt - v.accel) * Math.min(1, dt * 12);
        v.lastVf = c.vf;
      }
      const live = race.phase === 'racing' || race.phase === 'finished';
      v.view.update({ speed: c.vf, steer: live ? r.input.steer : 0, yawRate: c.yawRate, accel: Math.max(-40, Math.min(40, v.accel)), braking: live && r.input.brake > 0.1, boosting: c.boosting, dt });
      if (dt > 0) this.effects(r, v, dt, i);
    }

    if (this.ghost) {
      const g = opts.ghost;
      this.ghost.root.visible = !!g;
      if (g) {
        sampleAt(this.track, wrapIndex(g.u, n), this.s);
        this.ghost.root.position.set(g.x, this.s.y, g.z);
        this.ghost.root.rotation.set(-Math.atan(this.s.grade), g.yaw, 0, 'YXZ');
      }
    }

    const p = race.player, me = this.shown[0]!;
    if (dt > 0) {
      if (p.car.impact > 2) this.camera.bump(Math.min(0.8, p.car.impact * 0.05));
    }
    this.camera.update({ x: me.x, y: me.y, z: me.z, yaw: me.yaw, vf: p.car.vf, vr: p.car.vr, grade: me.grade, boosting: p.car.boosting, index: p.car.i }, this.track, dt, opts.lookBack);
    this.streaks.update(this.camera.camera, opts.lookBack ? 0 : p.car.vf, p.car.boosting, opts.streaks, dt);
    this.finishFrame(me.x, me.y, me.z, dt);
    // The hood camera sits inside the bodywork.
    me.view.root.visible = this.camera.mode !== 'hood';
  }

  private effects(r: RaceCar, v: Shown, dt: number, index: number): void {
    const c = r.car, view = v.view, sn = Math.sin(v.yaw), cs = Math.cos(v.yaw), d = r.damage;
    view.setDamage(d);
    const total = d.front + d.rear + d.left + d.right;
    if (total > v.hurt + 0.05) {
      for (let k = 0; k < 14; k++) this.sparks.emit(v.x + sn * 1.6, v.y + 0.5, v.z + cs * 1.6, sn * c.vf * 0.8 + (Math.random() - 0.5) * 9, 2 + Math.random() * 4, cs * c.vf * 0.8 + (Math.random() - 0.5) * 9, 0.12 + Math.random() * 0.12, 0.35 + Math.random() * 0.4, 1, SPARK);
    }
    v.hurt = total;
    // A badly bent nose smokes.
    if (d.front > 0.5 && Math.random() < dt * 26 * d.front) {
      this.smoke.emit(v.x + sn * 1.5, v.y + 0.85, v.z + cs * 1.5, sn * c.vf * 0.8 + Math.random() - 0.5, 1.4 + Math.random(), cs * c.vf * 0.8 + Math.random() - 0.5, 0.5 + Math.random() * 0.3, 0.7 + Math.random() * 0.4, 0.2 + d.front * 0.25, SOOT);
    }
    const sliding = c.vf > 8 && (c.drifting || c.slip > 0.16);
    v.smoke = sliding ? v.smoke + dt * 46 : 0;
    for (let side = -1; side <= 1; side += 2) {
      const lx = side * view.rearTrack, x = v.x + cs * lx + sn * view.rearZ, z = v.z - sn * lx + cs * view.rearZ;
      this.skid.mark(index * 2 + (side > 0 ? 1 : 0), x, v.y, z, sliding ? Math.min(0.75, 0.2 + c.slip * 1.6) : 0);
      if (v.smoke >= 1) {
        const j = () => Math.random() - 0.5;
        this.smoke.emit(x + j() * 0.3, v.y + 0.25, z + j() * 0.3, sn * c.vf * 0.72 + j() * 1.6, 0.9 + Math.random(), cs * c.vf * 0.72 + j() * 1.6, 0.95 + Math.random() * 0.5, 0.75 + Math.random() * 0.5, Math.min(0.6, 0.26 + c.slip * 0.8), SMOKE);
      }
    }
    if (v.smoke >= 1) v.smoke %= 1;
    if (c.hit && Math.abs(c.vf) > 6) {
      const s = this.track.samples[c.i]!, side = Math.sign(c.d), nx = -s.tz * side, nz = s.tx * side, count = Math.min(9, 1 + Math.floor(c.impact));
      for (let k = 0; k < count; k++) {
        const along = (Math.random() - 0.3) * 3.4, up = Math.random();
        this.sparks.emit(v.x + nx + sn * along, v.y + 0.3 + up * 0.4, v.z + nz + cs * along,
          sn * c.vf * 0.6 - nx * Math.random() * 5 + (Math.random() - 0.5) * 4, 1.5 + up * 4, cs * c.vf * 0.6 - nz * Math.random() * 5 + (Math.random() - 0.5) * 4,
          0.12 + Math.random() * 0.12, 0.3 + Math.random() * 0.45, 1, SPARK);
      }
    }
  }

  private finishFrame(x: number, y: number, z: number, dt: number): void {
    this.smoke.update(dt, this.viewport);
    this.sparks.update(dt, this.viewport);
    this.frame.forEach((f) => f(this.time));
    // Snap the shadow camera to whole metres so its edges do not crawl.
    const [dx, dy, dz] = this.lamp ?? this.theme.sun.dir, l = 120 / Math.hypot(dx, dy, dz), sx = Math.round(x), sz = Math.round(z);
    this.sun.position.set(sx + dx * l, y + dy * l, sz + dz * l);
    this.sun.target.position.set(sx, y, sz);
  }

  viewport = 720;
  /** How bright this track is drawn, against 1 for Neon City. */
  get exposure(): number { return this.room ? 1 : this.theme.exposure ?? 1; }
  private lamp: [number, number, number] | null = null;

  /** Rooms have their own light, and people outdoors get a lamp on their faces. No lights are added, so no shader is rebuilt. */
  private light(room: Room | null, people: boolean): void {
    const t = this.theme, r = room && ROOM_LIGHT[room];
    this.room = room;
    this.hemi.color.set(r ? r.sky : t.hemi.sky);
    this.hemi.groundColor.set(r ? r.ground : t.hemi.ground);
    this.hemi.intensity = r ? 1.25 : people ? Math.max(1.3, t.hemi.intensity) : t.hemi.intensity;
    this.sun.color.set(r ? r.lamp : people ? 0xffe9d6 : t.sun.color);
    this.sun.intensity = r ? r.power : people ? Math.max(2.3, t.sun.intensity) : t.sun.intensity;
    const flip = this.cinema.reversed ? -1 : 1;
    this.lamp = r ? [-0.55 * flip, 0.9, 0.9 * flip] : null;
    if (people && !r) {
      // From behind the camera, to its left.
      const { tx, tz } = this.cinema.facing;
      this.lamp = [(tx * 0.9 - tz * 0.5) * flip, 0.8, (tz * 0.9 + tx * 0.5) * flip];
    }
  }

  /** Sets up one view of a cutscene. Cars, people, props and rooms already built are kept for the next one. */
  shoot(view: View, take: Take, player: CarId, episode: number): void {
    if (this.shown.length) this.clearCars();
    this.smoke.clear();
    this.sparks.clear();
    this.skid.clear();
    this.blast?.clear();
    const cast = view.cars.map((mark) => {
      const { name } = mark, car = sceneCar(name, player);
      let a = this.actors.find((x) => x.name === name);
      if (!a) {
        a = { name, car, mark, view: new CarView(this.models, car, name === 'You' ? undefined : RIVAL_LIVERIES[RIVAL_NAMES.indexOf(name)]).addTo(this.scene) };
        this.actors.push(a);
      }
      a.mark = mark;
      return a;
    });
    for (const a of this.actors) a.view.root.visible = cast.includes(a);
    const people = view.people.map((mark) => {
      // Your suit is fresh out of the packet in the first episode and a wreck by the last.
      const name = mark.name === 'You' ? (episode === 0 ? 'YouNew' : episode >= 4 ? 'YouWorn' : 'You') : mark.name;
      let p = this.people.find((x) => x.name === name);
      if (!p) this.people.push((p = new Person(name, this.surface).addTo(this.scene)));
      p.hold(mark.item, mark.pose === 'carry');
      return { person: p, mark };
    });
    for (const p of this.people) p.root.visible = people.some((x) => x.person === p);
    const props = view.props.map((mark) => {
      const key = `${mark.name}:${mark.variant ?? ''}`;
      let root = this.props.get(key);
      if (!root) {
        const inner = buildProp(mark.name as Prop, mark.variant, this.surface);
        root = new Group();
        root.add(inner);
        this.props.set(key, root);
        this.scene.add(root);
      }
      return { root, mark };
    });
    this.props.forEach((g) => (g.visible = props.some((x) => x.root === g)));
    const room = view.at === 'road' ? null : view.at;
    if (room && !this.rooms.has(room)) {
      const g = buildRoom(room, this.surface);
      this.rooms.set(room, g);
      this.scene.add(g);
    }
    this.rooms.forEach((g, name) => (g.visible = name === room));
    this.shotAt = this.time;
    this.cinema.begin(view, cast, people, props, take);
    this.light(room, people.length > 0 && view.cam !== 'post');
  }
  private shotAt = 0;

  /** Whose mouth moves. */
  speaks(name: string): void { this.cinema.speaker = name; }

  /** Something in the script happens now. True if it is loud. */
  cue(what: string): boolean {
    this.cinema.cue(what);
    const star = this.actors.find((a) => a.view.root.visible && a.mark === this.starMark), at = new Vector3(), push = new Vector3();
    let scale = 1;
    if (what === 'boom' || what === 'flare') {
      if (!star) return false;
      at.copy(star.view.root.position);
      if (what === 'boom') { star.view.root.visible = false; const { tx, tz } = this.cinema.facing; push.set(tx * 12, 0, tz * 12); this.people.forEach((p) => (p.root.visible = false)); scale = 1.5; }
    } else if (what === 'firework') { this.cinema.ahead(34, 8, 8, at); scale = 2.6; } else if (what === 'hill') { this.cinema.at(-62, -13, 1, at); scale = 6; } else if (what === 'span') { this.cinema.at(34, -9, 0, at); scale = 2; } else return false;
    (this.blast ??= new Blast(this.scene, this.surface)).fire(at, push, this.sparks, this.smoke, scale);
    return true;
  }
  private get starMark() { return this.cinema.star; }

  film(dt: number, still: boolean): Heard[] {
    this.time += dt;
    this.cinema.update(dt, still);
    this.rooms.forEach((g) => { if (g.visible) (g.userData.tick as ((t: number) => void) | undefined)?.(this.time - this.shotAt); });
    this.blast?.update(dt * this.cinema.pace);
    this.streaks.update(this.camera.camera, 0, false, false, dt);
    const f = this.cinema.focus;
    this.finishFrame(f.x, f.y, f.z, dt);
    return this.cinema.hear(dt);
  }

  /** Slow flight along the track for the menus. */
  cruise(dt: number): void {
    this.time += dt;
    const cam = this.camera.camera, u = (this.time * 7) / this.track.ds + this.track.n * 0.04;
    sampleAt(this.track, u, this.s);
    const { x, y, z, tx, tz } = this.s, sway = Math.sin(this.time * 0.11) * 4.5;
    cam.position.set(x - tz * sway, y + 3.6 + Math.sin(this.time * 0.17) * 1.4, z + tx * sway);
    sampleAt(this.track, u + 17, this.s);
    cam.lookAt(this.s.x + this.s.tz * sway * 0.6, this.s.y + 6.2, this.s.z - this.s.tx * sway * 0.6);
    if (cam.fov !== 62) { cam.fov = 62; cam.updateProjectionMatrix(); }
    this.finishFrame(x, y, z, dt);
  }

  dispose(): void {
    this.clearCars();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.env.dispose();
    this.streaks.dispose();
    disposeScene(this.scene);
    this.scene.clear();
  }
}
