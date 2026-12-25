import type { CarId } from './cars';
import script from './script.json' with { type: 'json' };
import type { TrackId } from './tracks';
import type { Difficulty } from './tuning';

export type EventKind = 'race' | 'duel' | 'hotlap' | 'knockout';
export type Stars = 0 | 1 | 2 | 3;
/** Best result per event id. */
export type StoryProgress = Record<string, Stars>;
export interface Line { who: string; how?: string; says: string }
/** When a radio call comes in: a place on a lap (counted from 1), seconds after GO, seconds before a cut, once ahead of somebody, or right after the call before it. */
export interface When { lap?: number; at?: number; secs?: number; cut?: number; passed?: string; next?: boolean }
export interface Call extends Line { clip: string; when: When }

export interface StoryEvent {
  id: string;
  kind: EventKind;
  name: string;
  track: TrackId;
  laps?: number;
  /** Duels only. */
  rival?: string;
  brief: Line[];
  radio: Call[];
  /** Said after any result worth a star. */
  won: Line[];
  /** What Longshot is giving on you once this one is behind you. */
  odds: string;
}
export interface Episode {
  name: string;
  about: string;
  /** Added to the player's own rival strength setting. */
  offset: number;
  /** Two events, then the main event. */
  events: [StoryEvent, StoryEvent, StoryEvent];
  /** Car handed over for the main event. */
  prize?: CarId;
}

export const SHOW = 'Overdrive Live';
export const KIND_NAMES: Record<EventKind, string> = { race: 'Race', duel: 'Duel', hotlap: 'Hot Lap', knockout: 'Knockout' };
/** Seconds after GO of the first cut, then between cuts. */
export const KNOCKOUT = { first: 35, every: 20 };
/** Stars needed from an episode's first two events before its main event opens. */
export const MAIN_NEEDS = 3;
export const STARTER: CarId = 'zenra';
/** Each driver keeps the same car all season. */
export const DRIVER_CARS: Record<string, CarId> = { Vega: 'zenra', Onyx: 'quinque', Kestrel: 'goliath', Prism: 'retura', Halo: 'quinque' };

/** The words belong to transcript.txt. Everything else about an event is decided here. */
const written = script as unknown as { episodes: { about: string }[]; events: Record<string, { brief: Line[]; radio: Line[]; won: Line[]; odds: string }>; missed: Record<EventKind, Line[]> };
type Plan = Pick<StoryEvent, 'kind' | 'name' | 'track' | 'laps' | 'rival'>;
const event = (id: string, plan: Plan, ...when: When[]): StoryEvent => { const w = written.events[id]!; return { id, ...plan, brief: w.brief, won: w.won, odds: w.odds, radio: w.radio.map((l, i) => ({ ...l, clip: `radio-${id}-${i + 1}`, when: when[i]! })) }; };
const episode = (i: number, name: string, offset: number, prize: CarId | undefined, ...events: Episode['events']): Episode => ({ name, offset, prize, about: written.episodes[i]!.about, events });

export const EPISODES: Episode[] = [
  episode(0, 'Late Entry', -20, 'retura',
    event('1-1', { kind: 'race', name: 'Cold Open', track: 'neon-city', laps: 2 }, { secs: 7 }, { lap: 1, at: 0.65 }),
    event('1-2', { kind: 'hotlap', name: 'Screen Test', track: 'overdrive-oval', laps: 2 }, { lap: 1, at: 0.45 }),
    event('1-3', { kind: 'race', name: 'Opening Night', track: 'harbor-nine', laps: 3 }, { lap: 2, at: 0.15 }),
  ),
  episode(1, 'Hard Contact', -12, 'goliath',
    event('2-1', { kind: 'race', name: 'Dusk Shift', track: 'desert-run', laps: 2 }, { lap: 1, at: 0.5 }),
    event('2-2', { kind: 'knockout', name: 'Last Call', track: 'harbor-nine' }, { cut: 10 }),
    event('2-3', { kind: 'duel', name: 'Grudge Match', track: 'reactor-loop', laps: 2, rival: 'Kestrel' }, { passed: 'Kestrel', lap: 2, at: 0.3 }),
  ),
  episode(2, 'On Location', -5, 'quinque',
    event('3-1', { kind: 'hotlap', name: 'Hothouse', track: 'glasshouse', laps: 2 }, { lap: 2, at: 0.05 }),
    event('3-2', { kind: 'knockout', name: 'Lights Out', track: 'skybridge' }, { lap: 1, at: 0.22 }),
    event('3-3', { kind: 'race', name: 'Cold Front', track: 'polar-array', laps: 3 }, { lap: 2, at: 0.2 }),
  ),
  episode(3, 'House Rules', 0, undefined,
    event('4-1', { kind: 'race', name: 'Prime Time', track: 'reactor-loop', laps: 3 }, { passed: 'Kestrel', lap: 2, at: 0.3 }),
    event('4-2', { kind: 'duel', name: 'Proof', track: 'desert-run', laps: 2, rival: 'Prism' }, { lap: 2, at: 0.12 }),
    event('4-3', { kind: 'knockout', name: 'Sudden Death', track: 'glasshouse' }, { secs: 48 }),
  ),
  episode(4, 'Two Seats', 6, undefined,
    event('5-1', { kind: 'hotlap', name: 'Qualifying', track: 'skybridge', laps: 2 }, { lap: 1, at: 0.5 }),
    event('5-2', { kind: 'knockout', name: 'Thinning the Field', track: 'polar-array' }, { secs: 22 }),
    event('5-3', { kind: 'duel', name: 'Friendly Fire', track: 'overdrive-oval', laps: 3, rival: 'Vega' }, { lap: 1, at: 0.36 }, { next: true }),
  ),
  episode(5, 'Season Finale', 12, undefined,
    event('6-1', { kind: 'race', name: 'Zero Hour', track: 'orbital-ring', laps: 3 }, { lap: 2, at: 0.1 }),
    event('6-2', { kind: 'knockout', name: 'Closing Time', track: 'neon-city' }, { lap: 1, at: 0.65 }),
    event('6-3', { kind: 'duel', name: 'The Title', track: 'orbital-ring', laps: 3, rival: 'Onyx' }, { lap: 1, at: 0.12 }, { lap: 2, at: 0.1 }, { lap: 3, at: 0.05 }),
  ),
];

/** What somebody says when you earn nothing. In a duel it is whoever beat you, otherwise one at random that was not heard last time. */
export function missedLine(e: StoryEvent, roll: number, last = ''): Line {
  const all = written.missed[e.kind], fits = e.kind === 'duel' ? all.filter((l) => l.who === e.rival) : all.filter((l) => l.says !== last && !(l.how === 'from episode 4' && episodeOf(e) < 3));
  return fits[Math.floor(roll * fits.length) % fits.length]!;
}

/** Is it time for this call? `lap` counts whole laps and the part of the one being driven. */
export function callDue({ when: w }: Call, r: { time: number; lap: number; nextCut: number; ahead(name: string): boolean; quiet: number }): boolean {
  if (w.next) return r.quiet > 0.6;
  if (w.secs !== undefined) return r.time >= w.secs;
  if (w.cut !== undefined) return r.nextCut - r.time <= w.cut;
  return w.passed !== undefined && r.time > 8 && r.ahead(w.passed) || w.lap !== undefined && r.lap >= w.lap - 1 + w.at!;
}

export const STORY_EVENTS: StoryEvent[] = EPISODES.flatMap((e) => e.events);
export const MAX_STARS = STORY_EVENTS.length * 3;

export const starsOf = (p: StoryProgress, id: string): Stars => p[id] ?? 0;
export const totalStars = (p: StoryProgress): number => STORY_EVENTS.reduce((a, e) => a + starsOf(p, e.id), 0);
export const episodeOf = (e: StoryEvent): number => EPISODES.findIndex((x) => x.events.includes(e));
/** The next episode opens after any star in the main event. */
export const episodeOpen = (p: StoryProgress, i: number): boolean => i === 0 || (episodeOpen(p, i - 1) && starsOf(p, EPISODES[i - 1]!.events[2].id) > 0);
export function eventOpen(p: StoryProgress, e: StoryEvent): boolean {
  const i = episodeOf(e), [a, b, main] = EPISODES[i]!.events;
  return episodeOpen(p, i) && (e !== main || starsOf(p, a.id) + starsOf(p, b.id) >= MAIN_NEEDS);
}
export const storyCars = (p: StoryProgress): CarId[] => [STARTER, ...EPISODES.filter((e) => e.prize && starsOf(p, e.events[2].id) > 0).map((e) => e.prize!)];
export const storyStrength = (e: StoryEvent, setting: Difficulty): Difficulty => Math.min(100, Math.max(0, setting + EPISODES[episodeOf(e)]!.offset));

/** Laps the rivals manage at strength 0, 25, 50, 75 and 100, best lap of a race, averaged over the field. */
const PACE: Record<TrackId, [number, number, number, number, number]> = {
  'neon-city': [50, 44.5, 41.2, 38, 37.2],
  'desert-run': [62.6, 56.1, 51.8, 48.5, 46.5],
  'overdrive-oval': [37.9, 33.8, 32.3, 31.1, 30.3],
  'harbor-nine': [59.7, 53.3, 49.3, 46.3, 44.6],
  'reactor-loop': [39.7, 35.5, 32.9, 30.7, 29.7],
  glasshouse: [55.8, 50.2, 46.2, 43, 41.9],
  skybridge: [57.6, 51.3, 47.8, 44.8, 43.7],
  'polar-array': [62.8, 56.1, 51.2, 47.9, 45.9],
  'orbital-ring': [42.5, 37.6, 35.6, 34.3, 34],
};
/** Lap times for one, two and three stars. */
export function hotLapTargets(track: TrackId, strength: Difficulty): [number, number, number] {
  const t = PACE[track], x = strength / 25, i = Math.min(3, Math.floor(x)), gold = t[i]! + (t[i + 1]! - t[i]!) * (x - i);
  return [gold * 1.1, gold * 1.04, gold].map((v) => Math.round(v * 10) / 10) as [number, number, number];
}

export function starsFor(e: StoryEvent, strength: Difficulty, r: { position: number; bestLap: number }): Stars {
  if (e.kind === 'hotlap') return (r.bestLap > 0 ? hotLapTargets(e.track, strength).filter((t) => r.bestLap <= t).length : 0) as Stars;
  if (e.kind === 'duel') return r.position === 1 ? 3 : 0;
  return Math.max(0, 4 - r.position) as Stars;
}
