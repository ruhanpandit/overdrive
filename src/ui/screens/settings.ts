import { DAMAGE_LEVELS, DAMAGE_NAMES } from '../../data/tuning';
import { STANDARD } from '../../input/gamepad';
import { bindable, bindKey, KEY_ACTIONS, KEY_LABELS, keyName, standardKeys, type KeyAction } from '../../input/keys';
import { bindPad, dpadSteers, PAD_ACTIONS, PAD_LABELS, spareDrift, type DeviceKind, type PadAction, type PadMapping } from '../../input/types';
import { h } from '../dom';
import { canFullscreen, isFullscreen, toggleFullscreen } from '../fullscreen';
import { key, padGlyph } from '../glyphs';
import type { Screen } from '../router';
import type { GameApi } from './api';

/** `level` (0 to 1) draws a slider with `ticks` steps. */
export interface Row { id: string; label: string; text: () => string; step: (d: number) => void; level?: () => number; ticks?: number; /** Given a way to redraw the row when its value changes by itself. */ watch?: (paint: () => void, el: HTMLElement) => void }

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
  r.watch?.(paint, el);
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

export function fullscreenRow(g: GameApi): Row {
  let refused = false, redraw = () => {};
  return {
    id: 'fullscreen', label: 'Full screen',
    text: () => (refused ? `Press ${keyName(g.input.keys.map.fullscreen[0]) || 'Enter'} on the keyboard` : isFullscreen() ? 'On' : 'Off'),
    step: () => void toggleFullscreen().then((ok) => { refused = !ok; redraw(); }),
    watch: (paint, el) => {
      redraw = paint;
      const change = () => { if (!el.isConnected) return document.removeEventListener('fullscreenchange', change); refused = false; paint(); };
      document.addEventListener('fullscreenchange', change);
    },
  };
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
    ...(canFullscreen() ? [fullscreenRow(g)] : []), quality, unitsRow(g), miniMapRow(g), damageRow(g),
    toggle('shake', 'Camera shake'), toggle('vibration', 'Controller vibration'),
  ];
  return {
    name: 'settings', hints: { move: 'Move and adjust', confirm: 'Change', back: 'Back' }, back: leave,
    el: h('div', {}, h('div', { class: 'panel wide' }, h('h1', {}, 'Settings'),
      h('div', { class: 'list' }, ...rows.map((r) => row(r, changed)),
        h('button', { class: 'item', type: 'button', 'data-nav': 'controls', onclick: () => g.router.show(controlsScreen(g, again)) }, h('span', {}, 'Controls and key bindings')),
        h('button', { class: 'item', type: 'button', 'data-nav': 'back', onclick: leave }, h('span', {}, 'Back'))))),
  };
}

/** Seconds to press something before giving up. The only way out for a player with just a controller. */
const LISTEN = 6;

export function controlsScreen(g: GameApi, leave: () => void): Screen {
  const { pads, keys } = g.input, data = g.store.data;
  let kind: DeviceKind = g.input.kind, stop: () => void = () => {};
  const note = h('p', { class: 'notice', role: 'status' });
  const help = 'Choose a control, then press the new key or button. Esc always pauses.';
  const cells: (() => void)[] = [], paint = () => cells.forEach((f) => f());
  const padMap = () => (pads.id ? pads.mappingFor(pads.id) : STANDARD);

  /** Marks one cell as waiting. Returns false once it has been cancelled. */
  const wait = (cell: HTMLElement, say: string, cancel: () => void): void => {
    stop();
    cell.classList.add('waiting');
    cell.replaceChildren('...');
    note.textContent = say;
    const timer = setTimeout(() => { stop(); note.textContent = 'Nothing was pressed, so nothing changed.'; }, LISTEN * 1000);
    stop = () => { stop = () => {}; clearTimeout(timer); cell.classList.remove('waiting'); cancel(); paint(); };
  };
  const done = (text: string) => { stop(); g.store.save(); paint(); note.textContent = text; };

  const keyCell = (a: KeyAction, slot: 0 | 1) => {
    const cell = h('button', { class: 'item bind', type: 'button', 'data-nav': `key-${a}-${slot}`, 'aria-label': `${KEY_LABELS[a]}, ${slot ? 'second key' : 'key'}`, onclick: () => {
      wait(cell, `Press a key for ${KEY_LABELS[a]}. Esc cancels${slot ? ', Backspace clears' : ''}.`, () => keys.listen(null));
      keys.listen((code) => {
        if (code === null) { stop(); note.textContent = help; return; }
        if (code === 'Backspace' && slot) { bindKey(keys.map, a, 1, ''); return done(`${KEY_LABELS[a]} has one key now.`); }
        if (!bindable(code)) { note.textContent = 'The browser or the menus need that key. Press another, or Esc to cancel.'; return; }
        const other = bindKey(keys.map, a, slot, code), left = other && keys.map[other].filter(Boolean).map(keyName).join(' or ');
        done(`${KEY_LABELS[a]} is now ${keyName(code)}.${other ? ` ${KEY_LABELS[other]} ${left ? `is ${left}` : 'has no key: choose one'}.` : ''}`);
      });
    } });
    cells.push(() => { const c = keys.map[a][slot]; cell.replaceChildren(c ? key(keyName(c)) : h('span', { class: 'unset' }, slot ? '-' : 'Not set')); });
    return cell;
  };
  const padCell = (a: PadAction) => {
    const cell = h('button', { class: 'item bind', type: 'button', 'data-nav': `pad-${a}`, 'aria-label': `${PAD_LABELS[a]}, controller`, onclick: () => {
      stop();
      if (pads.index < 0) { note.textContent = 'No controller found. Connect one and press any button on it.'; return; }
      const id = pads.id, needsButton = a === 'camera' || a === 'reset' || a === 'pause';
      const hear = () => pads.captureNext((b) => {
        if (needsButton && b.type !== 'button') { note.textContent = 'That one has to be a button.'; hear(); return; }
        const map = pads.mappingFor(id), other = bindPad(map, a, b);
        pads.mappings[id] = map;
        done(`${PAD_LABELS[a]} changed.${other ? ` ${PAD_LABELS[other]} took its old button.` : ''}`);
      });
      wait(cell, `Press a button for ${PAD_LABELS[a]}. Wait ${LISTEN} seconds to cancel.`, () => { pads.captureNext(null); keys.listen(null); });
      hear();
      keys.listen((code) => { if (code === null) { stop(); note.textContent = help; } });
    } });
    cells.push(() => {
      const show: DeviceKind = kind === 'keyboard' ? 'xbox' : kind, map = padMap(), std = pads.standard;
      cell.replaceChildren(...[padGlyph(show, map[a]), std && a === 'drift' && spareDrift(map) && padGlyph(show, { type: 'button', index: 5 }),
        std && a.startsWith('steer') && dpadSteers(map) && show !== 'generic' && padGlyph(show, { type: 'button', index: a === 'steerLeft' ? 14 : 15 })].filter((x) => x instanceof HTMLElement));
    });
    return cell;
  };

  const rows = KEY_ACTIONS.map((a) => h('tr', {}, h('th', { scope: 'row' }, KEY_LABELS[a]), h('td', {}, keyCell(a, 0)), h('td', {}, keyCell(a, 1)), h('td', {}, a === 'fullscreen' ? h('span', { class: 'unset' }, 'Keyboard only') : padCell(a))));
  const out = () => { stop(); leave(); };
  const again = () => g.router.show(controlsScreen(g, leave));
  note.textContent = help;
  paint();
  return {
    name: 'controls', hints: { move: 'Move', confirm: 'Change', back: 'Back' }, back: out,
    onKind: (k) => { if (k !== 'keyboard') kind = k; if (!rows.some((r) => r.querySelector('.waiting'))) paint(); },
    el: h('div', {}, h('div', { class: 'panel wide' }, h('h1', {}, 'Controls'), note,
      h('table', { class: 'controls' }, h('thead', {}, h('tr', {}, h('th', {}, 'Action'), h('th', {}, 'Key'), h('th', {}, 'Second key'), h('th', {}, 'Controller'))), h('tbody', {}, ...rows)),
      h('nav', { class: 'inline' },
        h('button', { class: 'item', type: 'button', 'data-nav': 'back', 'data-initial': true, onclick: out }, h('span', {}, 'Back')),
        h('button', { class: 'item', type: 'button', 'data-nav': 'defaults', onclick: () => {
          stop();
          Object.assign(data.keys, standardKeys());
          delete pads.mappings[pads.id];
          done('Every control is back to normal.');
        } }, h('span', {}, 'Restore defaults')),
        h('button', { class: 'item', type: 'button', 'data-nav': 'remap', onclick: () => {
          stop();
          if (pads.index < 0) note.textContent = 'No controller found. Connect one and press any button on it.';
          else g.router.show(remapScreen(g, again));
        } }, h('span', {}, 'Set up whole controller'))))),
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
