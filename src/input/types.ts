export type DeviceKind = 'keyboard' | 'xbox' | 'playstation' | 'generic';
export type MenuAction = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';
export type RaceButton = 'camera' | 'reset' | 'pause';

export const PAD_ACTIONS = ['accelerate', 'brake', 'steerLeft', 'steerRight', 'drift', 'boost', 'lookBack', 'camera', 'reset', 'pause'] as const;
export type PadAction = (typeof PAD_ACTIONS)[number];
export interface PadBinding { type: 'button' | 'axis'; index: number; dir?: 1 | -1 }
export type PadMapping = Record<PadAction, PadBinding>;

export const samePad = (a: PadBinding, b: PadBinding): boolean => a.type === b.type && a.index === b.index && (a.type === 'button' || a.dir === b.dir);

/** Sets one control. If something else used that button, it gets the old one in exchange, and is returned. */
export function bindPad(map: PadMapping, action: PadAction, to: PadBinding): PadAction | null {
  const other = PAD_ACTIONS.find((a) => a !== action && samePad(map[a], to)) ?? null;
  if (other) map[other] = map[action];
  map[action] = to;
  return other;
}

/** RB/R1 is a second drift button for as long as drift is on A/Cross and nothing else wants RB. */
export const spareDrift = (map: PadMapping): boolean => samePad(map.drift, { type: 'button', index: 0 }) && !PAD_ACTIONS.some((a) => samePad(map[a], { type: 'button', index: 5 }));
/** The D-pad steers too, unless something else was put on its left or right. */
export const dpadSteers = (map: PadMapping): boolean => !PAD_ACTIONS.some((a) => !a.startsWith('steer') && map[a].type === 'button' && (map[a].index === 14 || map[a].index === 15));

export const PAD_LABELS: Record<PadAction, string> = {
  accelerate: 'Accelerate', brake: 'Brake', steerLeft: 'Steer left', steerRight: 'Steer right', drift: 'Drift',
  boost: 'Boost', lookBack: 'Look back', camera: 'Change camera', reset: 'Reset to track', pause: 'Pause',
};
