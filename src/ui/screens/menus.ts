import { CARS } from '../../data/cars';
import { storyCars } from '../../data/story';
import { TRACKS, trackById } from '../../data/tracks';
import { keyName } from '../../input/keys';
import { formatTime, h, ordinal, svg } from '../dom';
import { canFullscreen, isFullscreen, toggleFullscreen } from '../fullscreen';
import type { Screen } from '../router';
import { mapShape, trackOf } from '../trackMap';
import type { FinishSummary, GameApi } from './api';
import { damageRow, row, settingsScreen, strengthRow, unitsRow } from './settings';

const img = (name: string) => `${import.meta.env.BASE_URL}assets/img/${name}`;
export const button = (id: string, label: string, onclick: () => void, extra: Record<string, string | boolean> = {}) =>
  h('button', { 'data-nav': id, class: 'item', type: 'button', onclick, ...extra }, h('span', {}, label));

export function loadingScreen(): { el: HTMLElement; set: (f: number) => void } {
  const fill = h('i'), bar = h('div', { class: 'progress', role: 'progressbar', 'aria-label': 'Loading', 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill);
  return {
    el: h('div', { class: 'loading', 'data-screen': 'loading' }, h('img', { src: img('emblem.webp'), alt: '', width: 120, height: 348 }), bar),
    set: (f) => { fill.style.transform = `scaleX(${f})`; bar.setAttribute('aria-valuenow', String(Math.round(f * 100))); },
  };
}

/** The button ignores the first second, so a key the player was already tapping cannot press it. */
export function messageScreen(title: string, text: string, action: string, run: () => void): Screen {
  const shown = performance.now(), guarded = () => { if (performance.now() - shown > 1000) run(); };
  return {
    name: 'message', hints: { confirm: action },
    el: h('div', {}, h('div', { class: 'panel dialog' }, h('h1', {}, title), h('p', {}, text), h('nav', { class: 'list' }, button('ok', action, guarded)))),
  };
}

/** Shown while the browser gives the graphics back. There is nothing to press by mistake. */
export function restoringScreen(): Screen {
  return { name: 'restoring', hints: {}, el: h('div', {}, h('div', { class: 'panel dialog', role: 'status' }, h('h1', {}, 'One moment'), h('p', {}, 'The browser dropped the 3D view. Bringing it back.'))) };
}

export function startScreen(g: GameApi): Screen {
  const tip = h('p', { class: 'tip', role: 'status' }, 'Using a controller? Press any button to wake it.');
  const full = () => void toggleFullscreen().then((ok) => { if (!ok) tip.textContent = `Browsers only allow full screen from the keyboard or mouse. Press ${keyName(g.input.keys.map.fullscreen[0]) || 'Enter'} or click Enter full screen.`; });
  const corner = canFullscreen() ? button('fullscreen', '', full, { class: 'item corner' }) : null;
  if (corner) {
    // The browser can also leave full screen by itself, so the words follow its event and not the click.
    const paint = () => { corner.textContent = isFullscreen() ? 'Exit full screen' : 'Enter full screen'; };
    const change = () => { if (corner.isConnected) paint(); else document.removeEventListener('fullscreenchange', change); };
    document.addEventListener('fullscreenchange', change);
    paint();
  }
  return {
    name: 'start', hints: { move: 'Move', confirm: 'Select' },
    el: h('div', {},
      h('h1', { class: 'wordmark' }, h('img', { src: img('wordmark.webp'), alt: 'Overdrive', width: 1400, height: 224 })),
      h('nav', { class: 'list big', 'aria-label': 'Main menu' },
        button('play', 'Play', () => g.goTracks('race')),
        button('story', 'Story', () => g.goStory()),
        button('trial', 'Time Trial', () => g.goTracks('trial')),
        button('settings', 'Settings', () => g.router.show(settingsScreen(g, () => g.goStart())))),
      corner,
      tip,
      h('p', { class: 'credit' }, 'M.O.N.C.H. Studios')),
  };
}

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export function trackScreen(g: GameApi): Screen {
  const { last, records } = g.store.data, race = g.mode === 'race';
  const about = h('p', { class: 'about', 'aria-live': 'polite' }, trackById(last.track).blurb);
  const cards = TRACKS.map((t) => {
    const m = mapShape(trackOf(t)), rec = records[t.id];
    const card = h('button', { class: 'card track', type: 'button', 'data-nav': t.id, 'data-initial': t.id === last.track, onclick: () => { g.chooseTrack(t.id); g.goCars(); } },
      svg(`<svg viewBox="${m.viewBox}" aria-hidden="true"><path class="edge" d="${m.path}"/><path class="line" d="${m.path}"/><path class="start" d="M-26 0H26" transform="translate(${m.start.x} ${m.start.y}) rotate(${m.start.angle + 90})"/></svg>`),
      h('div', {}, h('h2', {}, t.name),
        h('dl', {}, h('dt', {}, 'Length'), h('dd', { class: 'num' }, `${(trackOf(t).length / 1000).toFixed(2)} km`),
          h('dt', {}, 'Best lap'), h('dd', { class: 'num' }, rec ? formatTime(rec.lap) : 'None yet'))));
    card.addEventListener('focused', () => { about.textContent = t.blurb; });
    return card;
  });
  const save = () => { g.store.save(); g.settingsChanged(); };
  return {
    name: 'tracks', hints: { move: 'Move', confirm: 'Select', back: 'Back' }, back: () => g.goStart(),
    el: h('div', {}, h('header', {}, h('h1', {}, 'Select track'), h('p', {}, race ? 'Three laps against five rivals.' : 'Solo, endless laps. Chase your best.')),
      h('div', { class: 'cards tracks' }, ...cards), about, race && h('div', { class: 'under' }, row(strengthRow(g), save), row(damageRow(g), save), row(unitsRow(g), save))),
  };
}

export function carScreen(g: GameApi): Screen {
  const e = g.event, cars = e ? CARS.filter((c) => storyCars(g.store.data.story).includes(c.id)) : CARS;
  const initial = cars.find((c) => c.id === g.store.data.last.car) ?? cars[0]!;
  const stats = h('div', { class: 'stats' }), name = h('h2'), blurb = h('p');
  const show = (id: string) => {
    const c = CARS.find((x) => x.id === id)!;
    name.textContent = c.name;
    blurb.textContent = c.blurb;
    stats.replaceChildren(...(['speed', 'acceleration', 'grip', 'drift'] as const).map((k) => {
      const bar = h('i');
      bar.style.transform = `scaleX(${c.stats[k]})`;
      return h('div', { class: 'stat' }, h('span', {}, cap(k)), h('div', { class: 'bar', role: 'meter', 'aria-label': k, 'aria-valuenow': Math.round(c.stats[k] * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 }, bar));
    }));
    g.previewCar(c.id);
  };
  const tabs = cars.map((c) => {
    const b = button(c.id, c.name, () => { g.store.data.last.car = c.id; g.store.save(); g.startRace(); }, { 'data-initial': c === initial });
    b.addEventListener('focused', () => show(c.id));
    return b;
  });
  show(initial.id);
  return {
    name: 'cars', hints: { move: 'Move', confirm: 'Race', back: 'Back' }, back: () => (e ? g.openEvent(e) : g.goTracks()),
    el: h('div', {}, h('header', {}, h('h1', {}, 'Select car'), h('p', {}, e ? `${e.name}, ${trackById(e.track).name}${cars.length < CARS.length ? '. Win main events for more cars.' : ''}` : trackById(g.store.data.last.track).name)),
      h('section', { class: 'panel info' }, name, blurb, stats), h('nav', { class: 'tabs', 'aria-label': 'Cars' }, ...tabs)),
  };
}

/** With a notice, the player did not ask to pause: for a moment, taps meant for driving do not resume. */
export function pauseScreen(g: GameApi, notice: string | null): Screen {
  const shown = performance.now(), resume = () => { if (!notice || performance.now() - shown > 800) g.resume(); };
  return {
    name: 'pause', hints: { move: 'Move', confirm: 'Select', back: 'Resume' }, back: resume,
    el: h('div', {}, h('div', { class: 'panel dialog' }, h('h1', {}, 'Paused'), notice && h('p', { class: 'notice', role: 'alert' }, notice),
      h('nav', { class: 'list' },
        button('resume', 'Resume', resume, { 'data-initial': true }),
        button('restart', 'Restart', () => g.startRace()),
        button('settings', 'Settings', () => g.router.show(settingsScreen(g, () => g.router.show(pauseScreen(g, null))))),
        button('quit', g.event ? 'Back to season' : 'Quit', () => g.quit())))),
  };
}

export function resultsScreen(g: GameApi, s: FinishSummary): Screen {
  const p = s.race.player, lead = s.race.order[0]!.finishTime;
  const rows = s.race.order.map((r) => h('tr', { class: r.isPlayer ? 'me' : '' },
    h('td', { class: 'num' }, String(r.position)), h('td', {}, r.name), h('td', {}, r.def.name),
    h('td', { class: 'num' }, r.position === 1 ? formatTime(r.finishTime) : `+${(r.finishTime - lead).toFixed(3)}`)));
  return {
    name: 'results', hints: { move: 'Move', confirm: 'Select', back: 'Menu' }, back: () => g.goStart(),
    el: h('div', {}, h('div', { class: 'panel results' },
      h('h1', {}, `${ordinal(p.position)} place`), h('p', {}, s.race.def.name),
      h('div', { class: 'totals' },
        h('div', {}, h('small', {}, 'Total time'), h('b', { class: 'num' }, formatTime(p.finishTime))),
        h('div', {}, h('small', {}, 'Best lap'), h('b', { class: 'num' }, formatTime(p.bestLap)), s.record && h('em', { class: 'record' }, 'New record'))),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', { 'aria-label': 'Position' }, ''), h('th', {}, 'Driver'), h('th', {}, 'Car'), h('th', {}, 'Time'))), h('tbody', {}, ...rows)),
      h('nav', { class: 'inline' }, button('again', 'Race again', () => g.startRace(), { 'data-initial': true }),
        button('track', 'Change track', () => g.goTracks('race')), button('menu', 'Menu', () => g.goStart())))),
  };
}
