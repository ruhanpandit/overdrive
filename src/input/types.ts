export type DeviceKind = 'keyboard' | 'xbox' | 'playstation' | 'generic';
export type MenuAction = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';
export type RaceButton = 'camera' | 'reset' | 'pause';

export const PAD_ACTIONS = ['accelerate', 'brake', 'steerLeft', 'steerRight', 'drift', 'boost', 'lookBack', 'camera', 'reset', 'pause'] as const;
export type PadAction = (typeof PAD_ACTIONS)[number];
export interface PadBinding { type: 'button' | 'axis'; index: number; dir?: 1 | -1 }
export type PadMapping = Record<PadAction, PadBinding>;

export const PAD_LABELS: Record<PadAction, string> = {
  accelerate: 'Accelerate', brake: 'Brake', steerLeft: 'Steer left', steerRight: 'Steer right', drift: 'Drift',
  boost: 'Boost', lookBack: 'Look back', camera: 'Change camera', reset: 'Reset to track', pause: 'Pause',
};
