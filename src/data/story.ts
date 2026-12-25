import type { CarId } from './cars';
import type { TrackId } from './tracks';
import type { Difficulty } from './tuning';

export type EventKind = 'race' | 'duel' | 'hotlap' | 'knockout';
export type Stars = 0 | 1 | 2 | 3;
/** Best result per event id. */
export type StoryProgress = Record<string, Stars>;
export type Line = [who: string, says: string];

export interface StoryEvent {
  id: string;
  kind: EventKind;
  name: string;
  track: TrackId;
  laps?: number;
  /** Duels only. */
  rival?: string;
  brief: Line[];
  /** Said after any result worth a star. */
  won: Line;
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

export const EPISODES: Episode[] = [
  {
    name: 'Late Entry', offset: -20, prize: 'retura',
    about: 'A year ago the leader\'s car exploded on live television. Tonight you get the empty seat.',
    events: [
      { id: '1-1', kind: 'race', name: 'Cold Open', track: 'neon-city', laps: 2,
        brief: [['Juno', 'Welcome to Overdrive Live. I\'m Juno. Tonight, five names you know, and one we added an hour ago.'], ['Vega', 'That seat was my teammate\'s. Finish in the top three and they\'ll let you keep it.']],
        won: ['Juno', 'The late entry is on the board. Somebody find out how to spell the name.'] },
      { id: '1-2', kind: 'hotlap', name: 'Screen Test', track: 'overdrive-oval', laps: 2,
        brief: [['Juno', 'Empty stadium, two laps, every camera on you. Your best one goes on the board.']],
        won: ['Vega', 'I watched the timing screen. So did Onyx.'] },
      { id: '1-3', kind: 'race', name: 'Opening Night', track: 'harbor-nine', laps: 3,
        brief: [['Juno', 'They closed a whole port for the first main event of the season. Four titles in a row belong to Onyx.'], ['Onyx', 'Enjoy the lights, rookie. They get turned off after one night.']],
        won: ['Vega', 'The seat is yours. So is the electric car nobody else wanted to charge.'] },
    ],
  },
  {
    name: 'Hard Contact', offset: -12, prize: 'goliath',
    about: 'Somebody is paying Kestrel to put you in a wall.',
    events: [
      { id: '2-1', kind: 'race', name: 'Dusk Shift', track: 'desert-run', laps: 2,
        brief: [['Vega', 'The desert is all long bends. Whoever keeps their speed through them wins.'], ['Kestrel', 'Or whoever is left.']],
        won: ['Juno', 'Clean, quick, and still in one piece. Kestrel looks disappointed.'] },
      { id: '2-2', kind: 'knockout', name: 'Last Call', track: 'harbor-nine',
        brief: [['Juno', 'Back at the port, with new rules. When the clock hits zero, whoever is last goes home. Then it starts again.'], ['Vega', 'You start at the back. You have thirty-five seconds to fix that.']],
        won: ['Prism', 'You were never last when it mattered. I checked the data.'] },
      { id: '2-3', kind: 'duel', name: 'Grudge Match', track: 'reactor-loop', laps: 2, rival: 'Kestrel',
        brief: [['Kestrel', 'Just us, half a mile underground. Nowhere to hide.'], ['Juno', 'One car against one car. Only the winner gets paid.']],
        won: ['Kestrel', 'Fair. Take the envelope. Take the Goliath too, I have three more.'] },
    ],
  },
  {
    name: 'On Location', offset: -5, prize: 'quinque',
    about: 'Glass gardens, open sky, polar ice. Somewhere out there is the proof.',
    events: [
      { id: '3-1', kind: 'hotlap', name: 'Hothouse', track: 'glasshouse', laps: 2,
        brief: [['Prism', 'I hold the lap record in these gardens. Please break it. Loudly, and in front of everybody.']],
        won: ['Prism', 'Two minutes exactly. I have most of my files back, and you have my record.'] },
      { id: '3-2', kind: 'knockout', name: 'Lights Out', track: 'skybridge',
        brief: [['Juno', 'Six cars start above the clouds. One leaves every twenty seconds. By road, we hope.'], ['Halo', 'Don\'t look down.']],
        won: ['Juno', 'I have been told to stop asking what is under the clouds.'] },
      { id: '3-3', kind: 'race', name: 'Cold Front', track: 'polar-array', laps: 3,
        brief: [['Onyx', 'You\'ve had your fun with the others. Ice is different. Stay out of my mirrors.'], ['Vega', 'Onyx has never bothered to talk to me. You\'re worrying somebody.']],
        won: ['Juno', 'Half the season gone and the standings are a mess. We love it.'] },
    ],
  },
  {
    name: 'House Rules', offset: 0,
    about: 'Vane would like the champion to stay champion.',
    events: [
      { id: '4-1', kind: 'race', name: 'Prime Time', track: 'reactor-loop', laps: 3,
        brief: [['Vega', 'Back down to the reactor. Everyone else got new engines this morning. We got a memo.'], ['Juno', 'I just read the cards they hand me. Drive well.']],
        won: ['Vega', 'New engines, same result. I kept the memo.'] },
      { id: '4-2', kind: 'duel', name: 'Proof', track: 'desert-run', laps: 2, rival: 'Prism',
        brief: [['Prism', 'I was asked to slow you down. I said I would rather race you.'], ['Prism', 'Beat me, and the files are yours.']],
        won: ['Prism', 'Every command, every date, and Vane\'s name on all of it. Now you know what I know.'] },
      { id: '4-3', kind: 'knockout', name: 'Sudden Death', track: 'glasshouse',
        brief: [['Onyx', 'I never asked them for help.'], ['Juno', 'It is warm in the gardens tonight, and not from the lamps. Last car out, every twenty seconds, no second chances.']],
        won: ['Onyx', 'I sacked my team this morning. From now on, whatever I win, I win.'] },
    ],
  },
  {
    name: 'Two Seats', offset: 6,
    about: 'One place in the final is left. Vega wants it too.',
    events: [
      { id: '5-1', kind: 'hotlap', name: 'Qualifying', track: 'skybridge', laps: 2,
        brief: [['Juno', 'One clear lap above the clouds. Set a time, or watch the final at home.']],
        won: ['Halo', 'Good lap.'] },
      { id: '5-2', kind: 'knockout', name: 'Thinning the Field', track: 'polar-array',
        brief: [['Kestrel', 'No hard feelings about earlier. Some hard contact, maybe. It\'s slippery out.']],
        won: ['Kestrel', 'If I can\'t be in the final, I\'d rather it was you.'] },
      { id: '5-3', kind: 'duel', name: 'Friendly Fire', track: 'overdrive-oval', laps: 3, rival: 'Vega',
        brief: [['Vega', 'I got you this seat. I\'m still going to try and take it back.'], ['Juno', 'Winner meets Onyx. No draws.']],
        won: ['Vega', 'Go and win it. I\'ll be on your radio.'] },
    ],
  },
  {
    name: 'Season Finale', offset: 12,
    about: 'Win the title, and you get sixty seconds on air that nobody can cut.',
    events: [
      { id: '6-1', kind: 'race', name: 'Zero Hour', track: 'orbital-ring', laps: 3,
        brief: [['Juno', 'Final night, and we have run out of planet. Everyone races the ring once before the title.']],
        won: ['Juno', 'And that is how you warm up a vacuum.'] },
      { id: '6-2', kind: 'knockout', name: 'Closing Time', track: 'neon-city',
        brief: [['Prism', 'Neon City, where you were a late entry. My model says you win. It has been wrong about you before.']],
        won: ['Prism', 'Updated the model.'] },
      { id: '6-3', kind: 'duel', name: 'The Title', track: 'orbital-ring', laps: 3, rival: 'Onyx',
        brief: [['Vega', 'No traffic, no weather, no ground. Just you and Onyx.'], ['Onyx', 'No team orders, no memo. Show me.']],
        won: ['Onyx', 'You have sixty seconds, champion. Make them count.'] },
    ],
  },
];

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
