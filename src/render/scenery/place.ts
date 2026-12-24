import type { Rng } from '../../sim/rng';
import type { Track } from '../../sim/track';
import type { Ground } from '../terrain';

export interface Spot { x: number; y: number; z: number; /** Faces the road. */ yaw: number; side: number; index: number }

/** Minimum gap between a wall and any solid scenery. */
export const SCENERY_GAP = 4;

/** Rejects spots that touch any part of the track or anything already placed. */
export class Placer {
  private readonly taken: { x: number; z: number; r: number }[] = [];
  constructor(readonly track: Track, readonly ground: Ground, readonly rng: Rng) {}

  free(x: number, z: number, radius: number, gap = SCENERY_GAP): boolean {
    if (this.ground.clearance(x, z) < radius + gap) return false;
    return this.taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + radius);
  }

  claim(x: number, z: number, r: number): void {
    this.taken.push({ x, z, r });
  }

  /** Walks along both sides of the track, offering a spot every `spacing` metres. */
  along(spacing: number, distance: () => number, radius: () => number, use: (s: Spot, r: number) => void, sides = [-1, 1]): void {
    const { track, rng } = this, stride = Math.max(1, Math.round(spacing / track.ds));
    for (let i = 0; i < track.n; i += stride) for (const side of sides) {
      const j = (i + Math.floor(rng() * stride * 0.6)) % track.n, s = track.samples[j]!;
      const r = radius(), d = side * (s.w / 2 + distance() + r);
      const x = s.x - s.tz * d, z = s.z + s.tx * d;
      if (!this.free(x, z, r)) continue;
      this.claim(x, z, r);
      use({ x, z, y: this.ground.heightAt(x, z), yaw: Math.atan2(side * s.tz, -side * s.tx), side, index: j }, r);
    }
  }
}
