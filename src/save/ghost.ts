import type { CarId } from '../data/cars';
import type { Ghost } from './storage';

const RATE = 15, POS = 20, ANG = 1000;

/** Samples the player's lap at 15 Hz. */
export class GhostRecorder {
  private frames: number[] = [];
  private next = 0;

  reset(): void {
    this.frames = [];
    this.next = 0;
  }

  /** `t` is time since the lap started. */
  record(t: number, x: number, z: number, yaw: number): void {
    if (t < this.next || this.frames.length > 27000) return;
    this.frames.push(Math.round(x * POS), Math.round(z * POS), Math.round(yaw * ANG));
    this.next = (Math.floor(t * RATE) + 1) / RATE;
  }

  finish(car: CarId, lap: number): Ghost | null {
    const f = this.frames;
    if (f.length < 6) return null;
    return { car, lap, data: f.map((v, i) => (i < 3 ? v : v - f[i - 3]!)) };
  }
}

export class GhostPlayer {
  private readonly f: number[];
  constructor(readonly ghost: Ghost) {
    this.f = [...ghost.data];
    for (let i = 3; i < this.f.length; i++) this.f[i]! += this.f[i - 3]!;
  }

  at(t: number): { x: number; z: number; yaw: number } | null {
    const n = this.f.length / 3, q = t * RATE, i = Math.floor(q);
    if (t < 0 || i >= n - 1) return null;
    const k = q - i, get = (o: number) => this.f[i * 3 + o]! + (this.f[i * 3 + 3 + o]! - this.f[i * 3 + o]!) * k;
    const a = this.f[i * 3 + 2]! / ANG, b = this.f[i * 3 + 5]! / ANG;
    return { x: get(0) / POS, z: get(1) / POS, yaw: a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k };
  }
}
