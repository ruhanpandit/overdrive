/** Every handling number lives here. Units are metres, seconds and radians. */
export interface CarParams {
  vTop: number;
  accel: number;
  brake: number;
  coast: number;
  reverseTop: number;
  latAccel: number;
  minRadius: number;
  yawResponse: number;
  gripRate: number;
  driftGripRate: number;
  driftYawMul: number;
  driftRecover: number;
  driftKeep: number;
  boostAccel: number;
  boostTopMul: number;
  boostSeconds: number;
}

export const CAR: CarParams = {
  vTop: 78,
  accel: 16,
  brake: 32,
  coast: 3,
  reverseTop: 12,
  latAccel: 28,
  minRadius: 9,
  yawResponse: 8,
  gripRate: 9,
  driftGripRate: 2.2,
  driftYawMul: 1.35,
  driftRecover: 0.35,
  driftKeep: 0.6,
  boostAccel: 12,
  boostTopMul: 1.18,
  boostSeconds: 3,
};

export const SIM_DT = 1 / 120;
export const MAX_STEPS_PER_FRAME = 12;

export const RACE = {
  cars: 6,
  checkpoints: 8,
  countdown: 3,
  gridRowGap: 9,
  gridFirstRow: 8,
  gridSide: 3,
  wrongWaySeconds: 1.5,
  stuckSeconds: 3,
  resetSpeed: 8,
  /** Fraction of gravity felt along the slope. */
  slopeGravity: 9.8 * 0.5,
};

/** Hitbox sizes are in cars.ts. `passes` settles pile-ups where one push causes another overlap. */
export const CONTACT = { restitution: 0.2, maxDv: 6, passes: 4 };

/** Rival strength, 0 to 100. */
export type Difficulty = number;

export type DamageLevel = 'off' | 'light' | 'realistic';
export const DAMAGE_LEVELS: readonly DamageLevel[] = ['off', 'light', 'realistic'];
export const DAMAGE_NAMES: Record<DamageLevel, string> = { off: 'Off', light: 'Light', realistic: 'Realistic' };
/** Hits slower than `threshold` (m/s into the obstacle) do nothing. The rest are the most a wrecked car can lose. */
export const DAMAGE: Record<DamageLevel, { threshold: number; perMetrePerSecond: number; speed: number; accel: number; grip: number; pull: number }> = {
  off: { threshold: Infinity, perMetrePerSecond: 0, speed: 0, accel: 0, grip: 0, pull: 0 },
  light: { threshold: 7, perMetrePerSecond: 1 / 110, speed: 0.1, accel: 0.15, grip: 0.1, pull: 0 },
  realistic: { threshold: 4, perMetrePerSecond: 1 / 45, speed: 0.3, accel: 0.4, grip: 0.3, pull: 0.12 },
};
/** Each car in a crash takes this share of the closing speed. */
export const CRASH_SHARE = 0.5;
/** One crash lasts many steps. Only harder hits count again until this much speed per second has faded. */
export const SHOCK_FADE = 40;

export const AI = {
  /** These three are for rival strength 0, 25, 50, 75 and 100. Fraction of latAccel used to plan corner speed: */
  cornerGrip: [0.557, 0.713, 0.838, 0.93, 0.995],
  /** How much of the racing line they use. */
  lineUse: [0, 0.3, 0.55, 0.8, 1],
  /** Planned braking. The cars can do 32. */
  planBrake: [18, 20, 23.5, 27, 29.5],
  maxGrip: 1,
  /** Metres kept between the racing line and the wall. */
  lineMargin: 3,
  /** Share of speed given up per metre off the line. */
  offLineCaution: 0.01,
  /** Rivals weaker than this never boost. */
  boostFrom: 30,
  /** Bends tighter than this many metres are drifted for boost. */
  driftRadius: [90, 90, 110, 150, 190],
  paceVariation: 0.04,
  rubberBand: 0.04,
  lineOffset: 0.3,
  avoidDistance: 25,
  /** Clear road a rival leaves before moving in front of somebody: metres, plus seconds at the speed they are catching up. */
  cutInRoom: 9,
  cutInTime: 0.9,
  /** m/s of extra speed allowed per metre of gap to a car that is in the way. */
  followGain: 2.4,
};

/** Reads a five-entry table at a rival strength from 0 to 100. */
export function atStrength(t: readonly number[], level: Difficulty): number {
  const x = Math.min(100, Math.max(0, level)) / 25, i = Math.min(3, Math.floor(x));
  return t[i]! + (t[i + 1]! - t[i]!) * (x - i);
}
