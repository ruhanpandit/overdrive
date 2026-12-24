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

export const CONTACT = { radius: 1.0, offset: 1.3, restitution: 0.2, maxDv: 6 };

export type Difficulty = 'easy' | 'normal' | 'hard';

export const AI = {
  /** Fraction of latAccel used to plan corner speed. */
  cornerGrip: { easy: 0.62, normal: 0.76, hard: 0.88 } as Record<Difficulty, number>,
  paceVariation: 0.04,
  rubberBand: 0.04,
  planBrake: 20,
  lineOffset: 0.3,
  avoidDistance: 25,
};
