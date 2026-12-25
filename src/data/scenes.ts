import type { CarId } from './cars';
import { FILM } from './film';
import { shot, time, type Plan, type Take, type Timing } from './film/lang';
import script from './script.json' with { type: 'json' };
import { guess, type Recording } from './speech';
import { DRIVER_CARS, type Line } from './story';
import voiceLines from './voiceLines.json' with { type: 'json' };

/**
 * The cutscenes of story mode. What is said and shown comes word for word from the transcript, through script.json (`npm run script`).
 * How it is filmed is in film/, one file per episode.
 */
interface Written { beats: { note?: string; who?: string; how?: string; says?: string }[]; big?: string; title?: string; plate?: string[] }
export interface Shot { lines: Line[]; big?: string; title?: { over: string; name: string }; plate?: { name: string; role: string }; plan: Plan; recap: boolean }
export interface Scene { id: string; shots: Shot[] }

/** Everyone who is heard. */
export const CAST: Record<string, { role: string }> = {
  Juno: { role: 'Host of Overdrive Live' }, Vega: { role: 'Your teammate' }, Onyx: { role: 'Champion, four years running' }, Kestrel: { role: 'Leaves dents' },
  Prism: { role: 'Records everything' }, Halo: { role: 'Few words' }, Sable: { role: 'Had your seat' }, Vane: { role: 'Producer' }, Pell: { role: 'Control room operator' },
  Unknown: { role: 'Unknown signal' }, 'Voice on the phone': { role: 'Longshot' },
};
export const sceneCar = (name: string, player: CarId): CarId => (name === 'You' ? player : DRIVER_CARS[name] ?? 'zenra');
/** Radio, recordings and voice-overs: nobody in the picture moves their mouth. */
export const unseen = (l: Line): boolean => /voice-over|radio|under the car/.test(l.how ?? '');
const between = (l: Line): string => (/radio/.test(l.how ?? '') ? 'Over the radio' : /voice-over/.test(l.how ?? '') ? 'On air' : CAST[l.who]!.role);
export { between as standing };
export type { Line };

/** Stands in for a shot nobody has directed yet, so the story can always be played. */
const blank = (): Plan => shot({ tail: 1.5 }, { set: 'garage', play: '0~E cam at=-1.6,1.5,3.2 to=0,1,-1 f=45' });
export const SCENES: Scene[] = Object.entries(script.scenes as Record<string, Written[]>).map(([id, shots]) => ({
  id, shots: shots.map((x, i): Shot => {
    const [over, name] = x.title?.split(': ') ?? [];
    return {
      lines: x.beats.filter((b) => b.says) as Line[], big: x.big, title: name ? { over: over!, name } : undefined, plate: x.plate && { name: x.plate[0]!, role: x.plate[1] ?? '' },
      plan: FILM[id]?.[i] ?? blank(), recap: x.big === 'PREVIOUSLY',
    };
  }),
}));
export const directed = (id: string, shotIndex: number): boolean => !!FILM[id]?.[shotIndex];
const byId = new Map(SCENES.map((x) => [x.id, x]));
export const openingOf = (episode: number): Scene => byId.get(`ep${episode + 1}-open`)!;
export const beforeEvent = (event: string): Scene => byId.get(`ep${event}`)!;
/** Played after the first star in an episode's main event. */
export const afterEpisode = (episode: number): Scene => byId.get(`ep${episode + 1}-end`)!;

/** File name of the nth line of a shot, both counted from 0. */
export const clipOf = (scene: string, shotIndex: number, line: number): string => `${scene}-${shotIndex + 1}-${line + 1}`;
const SPOKEN = voiceLines as unknown as Record<string, Recording>;
export const recorded = (clip: string, says: string): Pick<Recording, 'seconds' | 'parts'> => {
  const r = SPOKEN[clip];
  if (r?.text === says) return r;
  const parts = guess(says, clip);
  return { seconds: parts.at(-1)?.[1] ?? 0, parts };
};
export const spokenSeconds = (clip: string, says: string): number => recorded(clip, says).seconds;
export const timing = (scene: string, s: Shot, index: number): Timing => time(s.lines.map((_, k) => clipOf(scene, index, k)), s.lines.map((l) => l.says), recorded, s.plan);

/** The red badge is on for what the audience at home can see. */
export function onAir(s: Shot, take: Take): boolean {
  if (s.plan.live !== undefined) return s.plan.live;
  return !s.recap && s.big !== 'NEXT TIME' && (take.set === 'studio' || take.set === 'stage');
}
