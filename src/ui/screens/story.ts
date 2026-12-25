import { carById } from '../../data/cars';
import {
  EPISODES, episodeOf, episodeOpen, eventOpen, hotLapTargets, KIND_NAMES, KNOCKOUT, MAIN_NEEDS, MAX_STARS, SHOW, starsOf, STORY_EVENTS, storyStrength, totalStars,
  type Line, type Stars, type StoryEvent,
} from '../../data/story';
import { trackById } from '../../data/tracks';
import type { Race } from '../../sim/race';
import { formatTime, h, ordinal, svg } from '../dom';
import type { Screen } from '../router';
import { mapShape, trackOf } from '../trackMap';
import type { GameApi } from './api';
import { button } from './menus';
import { damageRow, row, strengthRow, unitsRow } from './settings';

export interface StoryOutcome { event: StoryEvent; race: Race; stars: Stars; strength: number; /** What this result opened, in plain words. */ opened: string[]; champion: boolean }

const stars = (n: number, of = 3) => h('span', { class: 'stars', role: 'img', 'aria-label': `${n} of ${of} stars` }, ...Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
const says = (lines: Line[]) => h('dl', { class: 'says' }, ...lines.flatMap(([who, text]) => [h('dt', {}, who === 'Juno' ? 'Juno, your host' : who), h('dd', {}, text)]));

/** What one, two and three stars take. */
function goals(e: StoryEvent, strength: number): [stars: number, text: string][] {
  if (e.kind === 'duel') return [[3, `Beat ${e.rival}`]];
  if (e.kind === 'hotlap') return hotLapTargets(e.track, strength).map((t, i): [number, string] => [i + 1, `Lap under ${formatTime(t)}`]).reverse();
  return e.kind === 'knockout' ? [[3, 'Last car running'], [2, 'Last two'], [1, 'Last three']] : [[3, 'Win'], [2, '2nd place'], [1, '3rd place']];
}
function rules(e: StoryEvent): string {
  if (e.kind === 'knockout') return `The car in last place is cut after ${KNOCKOUT.first} seconds, then every ${KNOCKOUT.every}.`;
  if (e.kind === 'hotlap') return `Alone on track, ${e.laps} laps. Your best lap counts.`;
  return e.kind === 'duel' ? `${e.laps} laps, one against one. Second place earns nothing.` : `${e.laps} laps against five rivals.`;
}

export function seasonScreen(g: GameApi, from: StoryEvent | null): Screen {
  const p = g.store.data.story;
  // Carry on from the last event until it has a star, then point at the next one.
  const next = from && !starsOf(p, from.id) ? from : (STORY_EVENTS.find((e) => eventOpen(p, e) && !starsOf(p, e.id)) ?? from ?? STORY_EVENTS[0]!);
  const pages = EPISODES.map((ep, i) => {
    const open = episodeOpen(p, i);
    return h('section', { class: 'episode' },
      h('p', {}, open ? ep.about : `Earn a star in the main event of episode ${i} to open this.`),
      h('div', { class: 'cards' }, ...ep.events.map((e, k) => {
        const ready = eventOpen(p, e), m = mapShape(trackOf(trackById(e.track)));
        const note = ready || !open ? `${KIND_NAMES[e.kind]}, ${trackById(e.track).name}` : `Needs ${MAIN_NEEDS} stars from this episode`;
        return h('button', { class: `card event${ready ? '' : ' locked'}`, type: 'button', 'data-nav': e.id, 'data-initial': e === next, 'aria-disabled': ready ? undefined : 'true', onclick: () => { if (ready) g.openEvent(e); } },
          h('small', {}, k === 2 ? 'Main event' : `Event ${k + 1}`), h('h2', {}, e.name), h('p', {}, note),
          h('div', { class: 'card-foot' }, stars(starsOf(p, e.id)), svg(`<svg viewBox="${m.viewBox}" aria-hidden="true"><path class="line" d="${m.path}"/></svg>`)));
      })),
      h('p', { class: 'prize' }, ep.prize ? `Main event prize: ${carById(ep.prize).name}` : ''));
  });
  const tabs = EPISODES.map((ep, i) => {
    const b = h('button', { class: `item${episodeOpen(p, i) ? '' : ' locked'}`, type: 'button', 'data-nav': `episode-${i + 1}`, onclick: () => { show(i); const first = pages[i]!.querySelector<HTMLElement>('.event:not(.locked)'); if (first) g.router.focus.set(first); } },
      h('small', {}, `Episode ${i + 1}`), h('span', {}, ep.name));
    // Keys preview an episode as they pass over it. The mouse has to click, or crossing the row would flip pages.
    b.addEventListener('focused', () => { if (!b.matches(':hover')) show(i); });
    return b;
  });
  const show = (i: number) => {
    pages.forEach((s, k) => { s.hidden = k !== i; });
    tabs.forEach((t, k) => t.setAttribute('aria-current', String(k === i)));
  };
  show(episodeOf(next));
  const save = () => { g.store.save(); g.settingsChanged(); };
  return {
    name: 'season', hints: { move: 'Move', confirm: 'Select', back: 'Back' }, back: () => g.goStart(),
    el: h('div', {}, (totalStars(p) > 0 || g.store.data.seen.length > 0) && button('restart-season', 'Restart season', () => g.router.show(restartScreen(g), false), { class: 'item restart' }), h('header', {}, h('h1', {}, SHOW), h('p', { class: 'num' }, `${totalStars(p)} of ${MAX_STARS} stars${starsOf(p, EPISODES[EPISODES.length - 1]!.events[2].id) ? '. Season champion.' : ''}`)),
      h('nav', { class: 'episodes', 'aria-label': 'Episodes' }, ...tabs), ...pages,
      h('div', { class: 'under' }, row(strengthRow(g), save), row(damageRow(g), save), row(unitsRow(g), save))),
  };
}

function restartScreen(g: GameApi): Screen {
  const p = g.store.data.story, keep = () => g.goStory();
  return {
    name: 'restart', hints: { move: 'Move', confirm: 'Select', back: 'Back' }, back: keep,
    el: h('div', {}, h('div', { class: 'panel dialog' }, h('h1', {}, 'Restart the season?'),
      h('p', {}, `This clears your ${totalStars(p)} stars, the cars you won in the story and the cutscenes you have seen. It cannot be undone.`),
      h('p', {}, 'Best laps, ghosts and settings stay.'),
      h('nav', { class: 'list' }, button('keep', 'Keep my progress', keep, { 'data-initial': true }), button('restart', 'Restart season', () => g.restartSeason())))),
  };
}

export function briefingScreen(g: GameApi, e: StoryEvent): Screen {
  const i = episodeOf(e), strength = storyStrength(e, g.store.data.last.difficulty);
  return {
    name: 'briefing', hints: { move: 'Move', confirm: 'Select', back: 'Back' }, back: () => g.goStory(),
    el: h('div', {}, h('p', { class: 'on-air' }, h('b', {}, 'Live'), `Episode ${i + 1}: ${EPISODES[i]!.name}`),
      h('div', { class: 'lower' },
        h('div', { class: 'panel' }, h('small', {}, `${KIND_NAMES[e.kind]}, ${trackById(e.track).name}`), h('h1', {}, e.name), says(e.brief),
          h('nav', { class: 'inline' }, button('go', 'Choose car', () => g.goCars(), { 'data-initial': true }), button('watch', 'Watch scene again', () => g.watchAgain(e)), button('back', 'Back', () => g.goStory()))),
        h('div', { class: 'panel goals' }, h('p', {}, rules(e)), h('ul', {}, ...goals(e, strength).map(([n, text]) => h('li', {}, stars(n), h('span', { class: 'num' }, text)))),
          h('small', {}, e.kind === 'hotlap' ? `Times for rival strength ${strength}` : `Rival strength ${strength}`)))),
  };
}

export function storyResultScreen(g: GameApi, o: StoryOutcome): Screen {
  const { event: e, race, stars: n } = o, p = race.player, win = n > 0;
  const title = e.kind === 'hotlap' ? formatTime(p.bestLap) : e.kind === 'duel' ? (win ? `You beat ${e.rival}` : `${e.rival} wins`) : e.kind === 'knockout' ? (p.position === 1 ? 'Last one running' : `Out in ${ordinal(p.position)}`) : `${ordinal(p.position)} place`;
  const missed: Line = e.kind === 'duel' ? [e.rival!, 'Come back when you\'ve found some more speed.'] : ['Vega', e.kind === 'hotlap' ? 'Not quick enough yet. Carry more speed into the corners and try again.' : e.kind === 'knockout' ? 'Get out of last place early. Save boost for the end of the clock.' : 'Top three or nothing. Drift for boost and spend it on the straights.'];
  const lead = race.order[0]!.finishTime;
  const time = (r: Race['player']) => e.kind === 'knockout' ? (r.outAt ? `Cut at ${formatTime(Math.round(r.outAt)).slice(0, -4)}` : r.position === 1 ? 'Winner' : 'Still in') : r.position === 1 ? formatTime(r.finishTime) : `+${(r.finishTime - lead).toFixed(3)}`;
  return {
    name: 'story-results', hints: { move: 'Move', confirm: 'Select', back: 'Season' }, back: () => g.leaveResults(),
    el: h('div', {}, h('div', { class: 'panel results' },
      h('small', {}, `${e.name}, ${KIND_NAMES[e.kind]}`),
      h('div', { class: 'verdict' }, h('h1', {}, o.champion ? 'Season champion' : title), stars(n)),
      says([win ? e.won : missed]),
      o.opened.length > 0 && h('ul', { class: 'opened' }, ...o.opened.map((t) => h('li', {}, t))),
      race.cars.length > 1
        ? h('table', {}, h('tbody', {}, ...race.order.map((r) => h('tr', { class: r.isPlayer ? 'me' : '' }, h('td', { class: 'num' }, String(r.position)), h('td', {}, r.name), h('td', {}, r.def.name), h('td', { class: 'num' }, time(r))))))
        : h('ul', { class: 'targets' }, ...goals(e, o.strength).map(([k, text]) => h('li', {}, stars(k), h('span', { class: 'num' }, text)))),
      h('nav', { class: 'inline' }, button('continue', 'Continue', () => g.leaveResults(), { 'data-initial': win }), button('retry', 'Try again', () => g.startRace(), { 'data-initial': !win })))),
  };
}
