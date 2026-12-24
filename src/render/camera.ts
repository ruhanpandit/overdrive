import { PerspectiveCamera, Vector3 } from 'three';
import { WALL_MARGIN } from '../sim/car';
import { emptySample, locate, sampleAt, type Track } from '../sim/track';

export type CameraMode = 'chase' | 'far' | 'hood';
export const CAMERA_MODES: CameraMode[] = ['chase', 'far', 'hood'];
const SETUP = { chase: { back: 6.2, up: 2.3, aim: 6, aimUp: 0.95 }, far: { back: 9.6, up: 3.7, aim: 6, aimUp: 0.8 }, hood: { back: -0.35, up: 1.12, aim: 14, aimUp: 0.95 } };

export interface CameraTarget {
  x: number; y: number; z: number; yaw: number; vf: number; vr: number; grade: number; boosting: boolean; index: number;
}

export class RaceCamera {
  readonly camera = new PerspectiveCamera(65, 16 / 9, 0.1, 2600);
  mode: CameraMode = 'chase';
  shakeAmount = 1;
  private yaw = 0;
  private height = 0;
  private slope = 0;
  private pull = 0;
  private fov = 65;
  private trauma = 0;
  private time = 0;
  private fresh = true;
  private readonly look = new Vector3();
  private readonly where = { i: 0, d: 0, u: 0 };
  private readonly s = emptySample();

  snap(): void {
    this.fresh = true;
    this.trauma = 0;
  }

  /** Kick the camera, 0..1. */
  bump(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(t: CameraTarget, track: Track, dt: number, lookBack: boolean): void {
    this.time += dt;
    const set = SETUP[this.mode], speed = Math.hypot(t.vf, t.vr), hood = this.mode === 'hood';
    // Follow where the car is going more than where it points, so drifts show its flank.
    const slide = t.vf > 4 ? Math.atan2(t.vr, t.vf) : 0;
    const want = hood ? t.yaw : t.yaw - slide * 0.75;
    const turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    const ease = (k: number) => (this.fresh ? 1 : 1 - Math.exp(-k * dt));
    this.yaw += turn * (hood ? 1 : ease(7.5));
    this.height += (t.y - this.height) * ease(hood ? 60 : 14);
    this.slope += (t.grade - this.slope) * ease(6);
    this.pull += ((t.boosting ? 1.3 : 0) + Math.min(1, speed / 90) * 0.5 - this.pull) * ease(3.5);
    this.fov += (65 + 17 * Math.min(1, speed / 80) ** 1.4 - this.fov) * ease(5);
    this.fresh = false;
    this.trauma = Math.max(0, this.trauma - dt * 1.8);

    const flip = lookBack ? -1 : 1, sn = Math.sin(this.yaw) * flip, cs = Math.cos(this.yaw) * flip;
    const back = hood ? (lookBack ? 2.6 : set.back) : set.back + this.pull;
    let x = t.x - sn * back, z = t.z - cs * back;

    // Stay between the walls. Scenery is always outside them, so this also keeps the view clear of buildings.
    locate(track, x, z, t.index, this.where);
    sampleAt(track, this.where.u, this.s);
    const limit = this.s.w / 2 - WALL_MARGIN * 0.6, over = Math.abs(this.where.d) - limit;
    if (over > 0) {
      const side = Math.sign(this.where.d);
      x += this.s.tz * side * over;
      z -= this.s.tx * side * over;
    }
    const y = Math.max(this.height - this.slope * flip * back + set.up, this.s.y + 0.6);

    const buzz = Math.max(0, (speed - 55) / 40) * 0.012 + (t.boosting ? 0.014 : 0), shake = (buzz + this.trauma ** 2 * 0.28) * this.shakeAmount;
    const n = (f: number, p: number) => Math.sin(this.time * f + p) * 0.6 + Math.sin(this.time * f * 1.73 + p * 2.1) * 0.4;
    this.camera.position.set(x + cs * n(41, 0) * shake, y + n(47, 2) * shake, z - sn * n(41, 0) * shake);
    this.look.set(t.x + sn * set.aim, this.height + this.slope * flip * set.aim + set.aimUp, t.z + cs * set.aim);
    this.camera.lookAt(this.look);
    this.camera.rotateZ(n(29, 4) * shake * 0.06);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
