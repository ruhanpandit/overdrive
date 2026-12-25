import { DAMAGE, type DamageLevel } from '../data/tuning';

/** 0 is untouched, 1 is wrecked. */
export interface Damage { front: number; rear: number; left: number; right: number }
/** Multipliers on the car's own figures, and a constant pull on the steering. */
export interface Wear { speed: number; accel: number; grip: number; pull: number }

export const noDamage = (): Damage => ({ front: 0, rear: 0, left: 0, right: 0 });
export const noWear = (): Wear => ({ speed: 1, accel: 1, grip: 1, pull: 0 });

/**
 * Adds a hit. `ahead` and `right` say where it came from, as a unit vector in the car's own frame.
 * Returns the amount added.
 */
export function addHit(d: Damage, level: DamageLevel, ahead: number, right: number, speed: number): number {
  const t = DAMAGE[level], amount = Math.min(1, (speed - t.threshold) * t.perMetrePerSecond);
  if (!(amount > 0)) return 0;
  const lengthways = amount * ahead * ahead, sideways = amount * right * right;
  if (ahead > 0) d.front = Math.min(1, d.front + lengthways); else d.rear = Math.min(1, d.rear + lengthways);
  if (right > 0) d.right = Math.min(1, d.right + sideways); else d.left = Math.min(1, d.left + sideways);
  return amount;
}

/** What the damage does: the nose costs speed and grip, the tail costs drive, a bent side pulls that way. */
export function updateWear(w: Wear, d: Damage, level: DamageLevel): void {
  const t = DAMAGE[level];
  w.speed = 1 - t.speed * (0.7 * d.front + 0.3 * d.rear);
  w.accel = 1 - t.accel * (0.4 * d.front + 0.6 * d.rear);
  w.grip = 1 - t.grip * (0.4 * d.front + 0.2 * (d.rear + d.left + d.right));
  w.pull = t.pull * (d.right - d.left);
}
