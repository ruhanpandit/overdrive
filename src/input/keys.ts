import { PAD_ACTIONS, PAD_LABELS } from './types';

/** Everything a key can be set to: what a controller can do, plus full screen. */
export const KEY_ACTIONS = [...PAD_ACTIONS, 'fullscreen'] as const;
export type KeyAction = (typeof KEY_ACTIONS)[number];
/** Two physical keys per action, as `KeyboardEvent.code`. Empty means not set. */
export type KeyMap = Record<KeyAction, [string, string]>;
export const KEY_LABELS: Record<KeyAction, string> = { ...PAD_LABELS, fullscreen: 'Full screen' };

export const standardKeys = (): KeyMap => ({
  accelerate: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], steerLeft: ['KeyA', 'ArrowLeft'], steerRight: ['KeyD', 'ArrowRight'],
  drift: ['Space', ''], boost: ['ShiftLeft', 'ShiftRight'], lookBack: ['KeyC', ''], camera: ['KeyV', ''], reset: ['KeyR', ''], pause: ['KeyP', ''], fullscreen: ['KeyF', ''],
});

/** Escape always pauses. Ctrl, Alt and the Windows key would set off browser shortcuts, and F-keys and Tab belong to the browser. */
export const bindable = (code: string): boolean => /^[A-Z][A-Za-z0-9]{1,24}$/.test(code) && !/^(Escape|Tab|Unidentified|ContextMenu|Backspace|F\d+|(Control|Alt|Meta|OS)(Left|Right)?)$/.test(code);

/**
 * Puts a key in a slot. If something else used it, that gets the old key in exchange.
 * Returns the action that changed as a result, if any.
 */
export function bindKey(map: KeyMap, action: KeyAction, slot: 0 | 1, code: string): KeyAction | null {
  const old = map[action][slot];
  if (old === code) return null;
  let other: KeyAction | null = null;
  if (code) for (const a of KEY_ACTIONS) for (const k of [0, 1] as const) if (map[a][k] === code) {
    map[a][k] = old;
    if (a !== action) other = a;
  }
  map[action][slot] = code;
  // No gaps: a lone key is always the first.
  for (const a of KEY_ACTIONS) if (!map[a][0]) map[a].reverse();
  return other;
}

/** A saved layout, or null if any of it is unusable. */
export function validKeys(v: unknown): KeyMap | null {
  if (typeof v !== 'object' || v === null) return null;
  const out = standardKeys(), used = new Set<string>();
  for (const a of KEY_ACTIONS) {
    const pair = (v as Record<string, unknown>)[a];
    if (!Array.isArray(pair) || pair.length !== 2) return null;
    for (const c of pair as unknown[]) {
      if (c === '') continue;
      if (typeof c !== 'string' || !bindable(c) || used.has(c)) return null;
      used.add(c);
    }
    out[a] = [pair[0] as string, pair[1] as string];
  }
  return out;
}

const NAMES: Record<string, string> = {
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', CapsLock: 'Caps Lock',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: '\'', Comma: ',', Period: '.', Slash: '/',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
  PageUp: 'Page Up', PageDown: 'Page Down',
};
let layout: ReadonlyMap<string, string> | null = null;
/** Learns what is printed on this keyboard, where the browser can tell, so an AZERTY player reads Z and not W. */
export async function readLayout(): Promise<void> {
  try {
    layout = await (navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> } }).keyboard?.getLayoutMap?.() ?? null;
  } catch { /* not allowed here */ }
}
export function keyName(code: string): string {
  if (NAMES[code] && !layout?.has(code)) return NAMES[code];
  const printed = layout?.get(code);
  if (printed?.trim()) return printed.toUpperCase();
  return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}

