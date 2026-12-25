import { DAMAGE_LEVELS, DAMAGE_NAMES } from '../../data/tuning';
import { STANDARD } from '../../input/gamepad';
import { PAD_ACTIONS, PAD_LABELS, type DeviceKind, type PadAction, type PadMapping } from '../../input/types';
import { h } from '../dom';
import { key, padGlyph } from '../glyphs';
import type { Screen } from '../router';
import type { GameApi } from './api';

/** `level` (0 to 1) draws a slider with `ticks` steps. */
export interface Row { id: string; label: string; text: () => string; step: (d: number) => void; level?: () => number; ticks?: number }

export function row(r: Row, changed: () => void): HTMLElement {
  const ticks = r.ticks ?? 10, value = h('b', { class: 'num' }), fill = h('i');
  const paint = () => { value.textContent = r.text(); if (r.level) fill.style.transform = `scaleX(${r.level()})`; };
  const el = h('button', { class: 'item row', type: 'button', 'data-nav': r.id, 'data-adjust': true }, h('span', {}, r.label), h('span', { class: 'value' }, r.level ? h('span', { class: 'bar' }, fill) : null, value));
  const go = (d: number) => { r.step(d); paint(); changed(); };
  el.addEventListener('adjust', (e) => go((e as CustomEvent<number>).detail));
  el.addEventListener('click', (e) => {
    const bar = r.level && el.querySelector('.bar')!.getBoundingClientRect();
    // Mouse clicks on a slider set it directly. Anything else steps forward.
    if (bar && e.detail > 0 && e.clientX >= bar.left - 6 && e.clientX <= bar.right + 6) {
      const target = Math.round(Math.min(1, Math.max(0, (e.clientX - bar.left) / bar.width)) * ticks);
      go(target - Math.round(r.level!() * ticks));
    } else go(1);
  });
  paint();
  return el;
}

export function strengthRow(g: GameApi): Row {
  const { last } = g.store.data;
  return {
    id: 'difficulty', label: 'Rival strength', ticks: 20, text: () => String(last.difficulty), level: () => last.difficulty / 100,
    step: (d) => { last.difficulty = Math.min(100, Math.max(0, Math.round(last.difficulty / 5 + d) * 5)); },
  };
}

export function damageRow(g: GameApi): Row {
  const s = g.store.data.settings, n = DAMAGE_LEVELS.length;
  return { id: 'damage', label: 'Damage', text: () => DAMAGE_NAMES[s.damage], step: (d) => { s.damage = DAMAGE_LEVELS[(DAMAGE_LEVELS.indexOf(s.damage) + d + n) % n]!; } };
}

export function unitsRow(g: GameApi): Row {
  const s = g.store.data.settings;
  return { id: 'units', label: 'Speed units', text: () => (s.units === 'mph' ? 'mph' : 'km/h'), step: () => { s.units = s.units === 'mph' ? 'kmh' : 'mph'; } };
}

export function miniMapRow(g: GameApi): Row {
  const s = g.store.data.settings;
  return { id: 'minimap', label: 'Mini-map', text: () => (s.miniMap === 'turn' ? 'Turns with you' : 'Whole track'), step: () => { s.miniMap = s.miniMap === 'turn' ? 'track' : 'turn'; } };
}

export function settingsScreen(g: GameApi, leave: () => void): Screen {
  const s = g.store.data.settings, changed = () => { g.store.save(); g.settingsChanged(); };
  const volume = (id: 'master' | 'music' | 'effects', label: string): Row => ({
    id, label, text: () => String(Math.round(s[id] * 100)), level: () => s[id], step: (d) => { s[id] = Math.min(1, Math.max(0, Math.round(s[id] * 10 + d) / 10)); },
  });
  const toggle = (id: 'shake' | 'vibration', label: string): Row => ({ id, label, text: () => (s[id] ? 'On' : 'Off'), step: () => { s[id] = !s[id]; } });
  const levels = ['auto', 'low', 'medium', 'high'] as const;
  const quality: Row = { id: 'quality', label: 'Quality', text: () => s.quality[0]!.toUpperCase() + s.quality.slice(1), step: (d) => { s.quality = levels[(levels.indexOf(s.quality) + d + levels.length) % levels.length]!; } };
  const again = () => g.router.show(settingsScreen(g, leave));
  const rows = [
    volume('master', 'Master volume'), volume('music', 'Music'), volume('effects', 'Effects'),
    quality, unitsRow(g), miniMapRow(g), damageRow(g),
    toggle('shake', 'Camera shake'), toggle('vibration', 'Controller vibration'),
  ];
  return {
    name: 'settings', hints: { move: 'Move and adjust', confirm: 'Change', back: 'Back' }, back: leave,
    el: h('div', {}, h('div', { class: 'panel wide' }, h('h1', {}, 'Settings'),
      h('div', { class: 'list' }, ...rows.map((r) => row(r, changed)),
        h('button', { class: 'item', type: 'button', 'data-nav': 'controls', onclick: () => g.router.show(controlsScreen(g, again)) }, h('span', {}, 'Controls')),
        h('button', { class: 'item', type: 'button', 'data-nav': 'back', onclick: leave }, h('span', {}, 'Back'))))),
  };
}

const KEYS: Record<PadAction, string[]> = {
  accelerate: ['W', 'Up'], brake: ['S', 'Down'], steerLeft: ['A', 'Left'], steerRight: ['D', 'Right'], drift: ['Space'],
  boost: ['Shift'], lookBack: ['C'], camera: ['V'], reset: ['R'], pause: ['Esc'],
};

export function controlsScreen(g: GameApi, leave: () => void): Screen {
  const body = h('tbody'), pads = g.input.pads;
  let kind: DeviceKind = g.input.kind;
  const paint = () => {
    const show: DeviceKind = kind === 'keyboard' ? 'xbox' : kind, map = pads.id ? pads.mappingFor(pads.id) : STANDARD, custom = !!pads.mappings[pads.id];
    body.replaceChildren(...PAD_ACTIONS.map((a) => h('tr', {}, h('th', { scope: 'row' }, PAD_LABELS[a]),
      h('td', {}, ...KEYS[a].map(key)), h('td', {}, padGlyph(show, map[a]), a === 'drift' && !custom ? padGlyph(show, { type: 'button', index: 5 }) : null,
        a.startsWith('steer') && !custom && show !== 'generic' ? padGlyph(show, { type: 'button', index: a === 'steerLeft' ? 14 : 15 }) : null))));
  };
  paint();
  const again = () => g.router.show(controlsScreen(g, leave));
  const note = h('p', { class: 'notice', role: 'status' });
  return {
    name: 'controls', hints: { move: 'Move', confirm: 'Select', back: 'Back' }, back: leave,
    onKind: (k) => { if (k !== 'keyboard') { kind = k; note.textContent = ''; } paint(); },
    el: h('div', {}, h('div', { class: 'panel wide' }, h('h1', {}, 'Controls'),
      h('table', { class: 'controls' }, h('thead', {}, h('tr', {}, h('th', {}, 'Action'), h('th', {}, 'Keyboard'), h('th', {}, 'Controller'))), body), note,
      h('nav', { class: 'inline' },
        h('button', { class: 'item', type: 'button', 'data-nav': 'remap', onclick: () => {
          if (pads.index < 0) note.textContent = 'No controller found. Connect one and press any button on it.';
          else g.router.show(remapScreen(g, again));
        } }, h('span', {}, 'Remap controller')),
        h('button', { class: 'item', type: 'button', 'data-nav': 'defaults', onclick: () => {
          if (!pads.id || !pads.mappings[pads.id]) { note.textContent = 'Already using the default layout.'; return; }
          delete pads.mappings[pads.id];
          g.store.save();
          note.textContent = 'Default layout restored.';
          paint();
        } }, h('span', {}, 'Restore defaults')),
        h('button', { class: 'item', type: 'button', 'data-nav': 'back', 'data-initial': true, onclick: leave }, h('span', {}, 'Back'))))),
  };
}

/** Walks through every action: "press the button for Accelerate". */
export function remapScreen(g: GameApi, leave: () => void): Screen {
  const pads = g.input.pads, id = pads.id, map: PadMapping = pads.mappingFor(id);
  const prompt = h('p', { class: 'prompt', 'aria-live': 'assertive' }), step = h('small', { class: 'num' });
  const done = h('ol', { class: 'done' });
  let i = 0;
  const stop = () => { pads.captureNext(null); leave(); };
  const next = () => {
    if (i === PAD_ACTIONS.length) {
      pads.mappings[id] = map;
      g.store.save();
      leave();
      return;
    }
    const a = PAD_ACTIONS[i]!;
    prompt.replaceChildren('Press the button for ', h('b', {}, PAD_LABELS[a]));
    step.textContent = `${i + 1} of ${PAD_ACTIONS.length}`;
    pads.captureNext((b) => {
      map[a] = b;
      done.append(h('li', {}, PAD_LABELS[a], ' ', padGlyph(g.input.kind, b)));
      i++;
      next();
    });
  };
  next();
  return {
    name: 'remap', hints: {}, back: stop,
    el: h('div', {}, h('div', { class: 'panel dialog' }, h('h1', {}, 'Remap controller'), step, prompt, done,
      h('nav', { class: 'list' }, h('button', { class: 'item', type: 'button', 'data-nav': 'cancel', onclick: stop }, h('span', {}, 'Cancel (Esc)'))))),
  };
}
