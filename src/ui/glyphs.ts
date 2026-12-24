import type { DeviceKind, PadBinding } from '../input/types';
import { h, svg } from './dom';

const SHAPES: Record<string, string> = {
  cross: '<path d="M6 6l8 8M14 6l-8 8"/>', circle: '<circle cx="10" cy="10" r="4.6"/>',
  square: '<rect x="5.6" y="5.6" width="8.8" height="8.8"/>', triangle: '<path d="M10 5l5 9H5z"/>',
};
const shape = (name: string) => svg(`<svg viewBox="0 0 20 20" class="ps ps-${name}" role="img" aria-label="${name}">${SHAPES[name]}</svg>`);

const NAMES: Record<Exclude<DeviceKind, 'keyboard'>, string[]> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'],
  playstation: ['cross', 'circle', 'square', 'triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'],
  generic: [],
};

export function padGlyph(kind: DeviceKind, b: PadBinding): HTMLElement {
  if (b.type === 'axis') {
    const name = b.index === 0 ? `Left stick ${b.dir === 1 ? 'right' : 'left'}` : `Axis ${b.index + 1}${b.dir === 1 ? '+' : '-'}`;
    return h('kbd', { class: 'glyph' }, name);
  }
  const name = kind === 'keyboard' ? undefined : NAMES[kind][b.index];
  if (name && SHAPES[name]) return h('kbd', { class: 'glyph round' }, shape(name));
  if (kind === 'xbox' && b.index < 4) return h('kbd', { class: `glyph round xb-${name}` }, name!);
  return h('kbd', { class: 'glyph' }, name ?? `Button ${b.index + 1}`);
}

export function key(name: string): HTMLElement {
  return h('kbd', { class: 'glyph' }, name);
}

/** Bottom bar hints for whichever device was used last. */
export function hintBar(kind: DeviceKind, items: { confirm?: string; back?: string; move?: string }): HTMLElement {
  const pad = kind !== 'keyboard', bar = h('div', { class: 'hints', 'data-device': kind });
  const add = (label: string | undefined, ...g: HTMLElement[]) => { if (label) bar.append(h('span', { class: 'hint' }, ...g, label)); };
  add(items.move, pad ? h('kbd', { class: 'glyph' }, 'D-pad') : key('Arrows'));
  add(items.confirm, pad ? padGlyph(kind, { type: 'button', index: 0 }) : key('Enter'));
  add(items.back, pad ? padGlyph(kind, { type: 'button', index: 1 }) : key('Esc'));
  return bar;
}
