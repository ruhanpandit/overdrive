import type { CarId } from './cars';
import script from './script.json' with { type: 'json' };
import voiceLines from './voiceLines.json' with { type: 'json' };
import { DRIVER_CARS } from './story';

/**
 * How story mode is filmed. What is said and shown comes word for word from transcript.txt, through script.json (`npm run script`).
 * This file holds the other half: a place, a camera, people, cars and props for each of its shots.
 */

/** Where a shot happens. Everything but the road is a set built away from the track. */
export const PLACES = ['road', 'studio', 'late', 'garage', 'potting', 'tent', 'cargo', 'control', 'empty', 'stage', 'corridor', 'backstage', 'bedroom', 'truck', 'cabin', 'ceiling'] as const;
export type Place = (typeof PLACES)[number];
/**
 * The first person or car named is the star.
 * Cars. place: gliding over an empty road. grid: along a parked line-up. face: two parked cars. front, side, chase: moving with the cars.
 * post: a low camera fixed at the roadside.
 * People. talk: close. low: from the knee. two: a pair side on. over: past the second person's shoulder. walk: coming toward the camera.
 * crew: everybody in a row. desk: medium, slowly pushing in. set: wherever `lens` says.
 */
export const CAMS = ['place', 'grid', 'face', 'front', 'side', 'chase', 'post', 'talk', 'low', 'two', 'over', 'walk', 'crew', 'desk', 'set'] as const;
export type Cam = (typeof CAMS)[number];
export const POSES = ['stand', 'open', 'walk', 'leave', 'cross', 'sit', 'perch', 'floor', 'crouch', 'lie', 'drive', 'lean', 'point', 'reach', 'hug', 'gasp', 'neck', 'ear', 'down', 'wave', 'hang', 'carry'] as const;
export type Pose = (typeof POSES)[number];
export const ITEMS = ['form', 'card', 'slip', 'cards', 'gauge', 'noodles', 'mic', 'flag', 'stick', 'apple', 'box', 'cup', 'pot', 'sandwich', 'soup', 'plate', 'clipboard', 'cash', 'camera', 'moth', 'fan', 'hose', 'glasses', 'gloves', 'letter', 'parts', 'bouquet', 'light', 'plug', 'shovel', 'hammer', 'tape', 'phone'] as const;
export type Item = (typeof ITEMS)[number];
export const PROPS = ['pegs', 'board', 'patch', 'barrier', 'jar', 'sign', 'console', 'chair', 'door', 'pizza', 'bench', 'hedge', 'hut', 'drum', 'crate', 'straw', 'paper', 'gap', 'span', 'sled', 'post', 'sheets', 'table', 'arch', 'trophy', 'button', 'chairs', 'dog', 'cookies', 'adverts', 'kerb', 'screen', 'calendar', 'fireworks', 'strip'] as const;
export type Prop = (typeof PROPS)[number];

/** Somebody or something in a shot. `side` is metres to their right of the centre, `along` metres toward the camera, `turn` in degrees. */
export interface Mark { name: string; pose?: Pose; item?: Item; variant?: string; side?: number; along?: number; turn?: number }
export interface View {
  cam: Cam; at: Place;
  people: Mark[]; cars: Mark[]; props: Mark[];
  /** Camera and target as along, side, up, then the field of view. */
  lens?: number[];
  /** A named part of the track. */
  spot?: string;
}
export interface Line { who: string; how?: string; says: string }
interface Beat { note?: string; who?: string; how?: string; says?: string }
interface Written { beats: Beat[]; big?: string; title?: string; plate?: string[] }
/** Something that happens on cue: a sound, an explosion or a trick of the picture. */
export type Cue = [beat: number, after: number, what: string];
interface Extra {
  /** Start of each later view in seconds. Without it, views follow the lines when there are as many, and are spread evenly otherwise. */
  at?: number[];
  even?: boolean;
  /** Silence before a line, by its place in the shot. */
  gaps?: Record<number, number>;
  /** Length of a silent beat, by its place in the shot. */
  holds?: Record<number, number>;
  /** Extra time at the end, or the whole length of a silent shot. */
  tail?: number;
  cues?: Cue[];
  /** Cars that drive: metres from the camera at the start, and metres a second. */
  roll?: [from: number, speed: number];
  /** The Minute: the clock at the start and end of the shot. */
  clock?: [from: number, to: number];
  /** Overrides the usual rule for the red badge. */
  live?: boolean;
  /** Seconds before the large words appear. */
  bigAt?: number;
  recap?: boolean;
}
export interface Shot extends Written, Extra { views: View[] }
export interface Scene { id: string; title?: { over: string; name: string }; shots: Shot[] }

/** Everyone who is heard. Colours match their cars. */
export const CAST: Record<string, { role: string }> = {
  Juno: { role: 'Host of Overdrive Live' }, Vega: { role: 'Your teammate' }, Onyx: { role: 'Champion, four years running' }, Kestrel: { role: 'Leaves dents' },
  Prism: { role: 'Records everything' }, Halo: { role: 'Few words' }, Sable: { role: 'Had your seat' }, Vane: { role: 'Producer' }, Pell: { role: 'Control room operator' },
  Unknown: { role: 'Unknown signal' }, 'Voice on the phone': { role: 'Longshot' },
};
export const sceneCar = (name: string, player: CarId): CarId => (name === 'You' ? player : DRIVER_CARS[name] ?? 'zenra');
/** Radio, recordings and voice-overs: nobody in the picture moves their mouth. */
export const unseen = (l: Line): boolean => /voice-over|radio|under the car/.test(l.how ?? '');

const mark = (text: string): Mark => {
  const m = /^(\w+)(?::([\w.]+))?(?:\+(\w+))?(?:@([-\d.,]+))?$/.exec(text);
  if (!m) throw new Error(`Cannot read "${text}"`);
  const [side, along, turn] = (m[4] ?? '').split(',').map((n) => (n ? Number(n) : undefined)), pose = POSES.find((p) => p === m[2]);
  return { name: m[1]!, pose, variant: pose ? undefined : m[2], item: m[3] as Item | undefined, side, along, turn };
};
/** `camera[lens] place@spot | people | cars | props`, each as Name:pose+item@side,along,turn. */
export function view(text: string): View {
  const [head, people, cars, props] = text.split('|').map((x) => x.trim()), m = /^(\w+)(?:\[([^\]]+)\])? (\w+)(?:@(\w+))?$/.exec(head!);
  if (!m) throw new Error(`Cannot read "${text}"`);
  const list = (x?: string) => (x ? x.split(/\s+/).map(mark) : []);
  return { cam: m[1] as Cam, lens: m[2]?.split(',').map(Number), at: m[3] as Place, spot: m[4], people: list(people), cars: list(cars), props: list(props) };
}
type Take = [views: string | string[], extra?: Extra];

// Set-ups that come back.
const DESK = 'desk studio | Juno+card', PELL = 'Pell:sit@-1.15,0.35,155', CONTROL = (vane: string, more = '') => `desk control | ${vane} ${PELL} | | console chair@-1.15,0.35,155 ${more}`;
const HANDSET = 'set[0.55,-0.45,2.02,-1.3,-0.5,2,30] garage | | | pegs:lit', CARD = 'set[0.72,0.05,1.46,0,0,1.38,36] late | | | paper:card', CORNER = 'set[0.4,0.1,1.37,0,0.1,1.335,34] late | | | paper:card';
const NIGHT = 'set[6.4,0.5,1.35,0,0,0.95,40] garage';

const FILM: Record<string, Take[]> = {
  'ep1-open': [
    [['chase road || Sable@0.6,0 Onyx@-1.4,-7', 'side road || Sable@-1.2,0 Onyx@-0.6,-6.4'], { cues: [[0, 0.8, 'tap'], [0, 2.3, 'tap'], [0, 3.6, 'tap'], [0, 5.2, 'tap']] }],
    ['set[0.75,1.0,1.18,0.05,0,1.12,40] cabin | SableThen:drive | | strip', { cues: [[0, 0, 'static']], live: false }],
    ['post road@nine | Grace+flag@6.6,-17 | Sable Onyx@1.4,-9 | barrier@5.4,-15.8', { roll: [-478, 34], gaps: { 1: 2.5 }, cues: [[1, 0.1, 'paper'], [1, 1.9, 'click']] }],
    ['post road@nine | Grace+flag@6.6,-17 | Sable Onyx@1.4,-12 | barrier@5.4,-15.8', { roll: [-92, 34], gaps: { 0: 3.6, 1: 1.3 }, tail: 1, bigAt: 2.7, cues: [[0, 1.3, 'boom'], [0, 2.6, 'lost'], [0, 2.7, 'static']] }],
    [DESK, { cues: [[0, 0, 'theme'], [0, 0, 'applause']], gaps: { 0: 1 } }],
    ['place road@nine ||| patch@0,34', { gaps: { 1: 0.9 }, cues: [[1, 0.1, 'paper']] }],
    ['set[4.4,1.5,0.62,0,0.1,0.75,42] garage | Vega:lie@0.55,0.5 You@-1.7,-2.6 | You@0,-1,90 | door@-1.9,-4.6', { gaps: { 0: 1.8 }, cues: [[0, 0.7, 'wrench']] }],
    ['two garage | Vega:reach+form You | You'],
    ['over garage | Vega You | | pegs'],
    [['talk garage | Vega | You', 'low garage | Vega:reach You@0.95,-0.5 | You'], { at: [1.6], gaps: { 0: 2 } }],
  ],
  'ep1-1': [
    [['set[0.75,1.0,1.2,0.05,0,1.12,40] cabin | Vega:drive', 'low road@grid | Onyx | Onyx', 'low road@grid | Kestrel | Kestrel', 'low road@grid | Prism+camera | Prism', 'low road@grid | Halo+moth | Halo'], { even: true }],
    ['walk road@grid | You | You@1.9,-7 Vega | sign@1.9,-3.9', { gaps: { 1: 0.9 } }],
    [CONTROL('Vane:perch+sandwich')],
  ],
  'ep1-2': [
    [DESK, { cues: [[0, 0.1, 'paper']] }],
    [['set[2.6,0.7,1.35,-5,-0.6,2.75,46] road@infield | Vega@-0.75,0,165 You@0.55,0.1,190 Rigger+hose@-3.9,-2.6,140 | | board:gap@0,-5', 'over road@infield | Vega You | | board:gap@0,-5'], { cues: [[0, 0, 'hose']] }],
    ['talk road@infield | Vega:reach | | board:gap@0.4,-5'],
  ],
  'ep1-3': [
    ['place road@quay ||| fireworks@0,30', { gaps: { 1: 2 }, cues: [[1, 0, 'firework'], [1, 1.2, 'dog'], [1, 1.6, 'dog']] }],
    ['over road@quay | Onyx You | You'],
    ['talk road@quay | Onyx | You'],
    ['two road@quay | Vega+gauge You Onyx:leave@0.5,-4,180 | You@-3,-6'],
  ],
  'ep1-end': [
    ['two stage | Juno:reach+mic You', { gaps: { 1: 2.6 }, cues: [[0, 0, 'applause']] }],
    [`${NIGHT} | You:sit@0.75,0,-35 Vega:floor+noodles@-0.7,0.2,20 | | pegs:lit crate@0.75,-0.05 door:frame@0,4.4`, { gaps: { 0: 1.6 }, cues: [[0, 0.7, 'static']] }],
    [[HANDSET, 'talk garage | Vega:floor+noodles | | pegs:lit'], { cues: [[0, 0, 'static'], [1, 0, 'static']], gaps: { 1: 1.4 } }],
    ['over garage | Vega You | | pegs', { cues: [[0, 0.1, 'click']], gaps: { 0: 1.2 } }],
    ['set[1.75,-0.3,1.62,0,0.05,1.2,44] truck | Kestrel:drive+cash', { tail: 1 }],
  ],
  'ep2-open': [
    [['set[0,0.5,3.05,-5,0.3,3.05,34] road | | | board:gap@0,-5', 'talk road | Onyx | You', HANDSET], { recap: true }],
    [['post road || Kestrel', 'chase road || Kestrel@0,0'], { roll: [-74, 34], at: [3.4], gaps: { 0: 2.9 }, cues: [[0, 2.15, 'tip'], [0, 2.2, 'wrench']] }],
    ['two control | Vane+pot Kestrel:open+cup | | console@0,-1.6'],
    ['over control | Kestrel:open+cup Vane'],
    ['over control | Vane:stand+cup Kestrel:open', { holds: { 3: 3 }, gaps: { 1: 0.5, 2: 0.7 } }],
  ],
  'ep2-1': [
    ['set[2.6,1.3,1.0,-0.1,-0.1,1.4,42] road@grid | Kestrel:lean@0,0,40 | You@-1.55,-0.6 Kestrel@2.6,-7', { cues: [[0, 0.3, 'ratchet']] }],
    [['set[0.75,1.0,1.18,0.05,0,1.1,40] cabin | You:drive', 'set[2.6,5.2,0.75,-2.4,0,0.7,46] road@grid || You@0,0 Kestrel:creep@0,-7', 'set[4.6,2,0.8,-2,0.1,0.8,40] road@grid || You@0,0 Kestrel@0,-5.2']],
  ],
  'ep2-2': [
    [DESK, { cues: [[0, 2.5, 'paper']] }],
    [['post road@quay || Halo', 'set[5.4,1.1,1.1,0,0.3,1.35,40] road@quay | Halo:wave@0.9,0.3 | Halo@-0.9,-1.2,35'], { roll: [-54, 26], at: [3.1], gaps: { 0: 4 }, tail: 0.6, cues: [[0, 1.4, 'flare'], [0, 3.2, 'hose']] }],
    [['set[0.9,0.35,1.75,-0.1,0,0.95,44] garage | Vega:lean@0,-0.75 | | pizza', 'over garage | Vega You | | pizza@0,0.75']],
    ['talk garage | Vega:down | You'],
  ],
  'ep2-3': [
    ['set[3.5,0.75,1.2,0,0.05,1.1,40] road | Kestrel:sit+apple@-0.45,0,-12 You:sit@0.55,0,14 | Kestrel@0,-2.95', { cues: [[0, 0, 'hum']] }],
    ['talk road | Kestrel:sit+apple | Kestrel@1.1,-4.2'],
    ['two road | Vega+gauge Kestrel:open | Kestrel@-0.5,-4 You'],
    ['over road | Kestrel:open Vega+gauge | Kestrel@-0.4,-3.4', { gaps: { 1: 0.5 } }],
  ],
  'ep2-end': [
    ['over garage | Kestrel:carry+box Vega | You | bench@0,-1.6'],
    ['talk garage | Vega+slip | You', { gaps: { 0: 1.4, 1: 0.8, 2: 0.9 } }],
    [CONTROL('Vane')],
    ['set[2.1,0.55,1.5,0,0.25,1.32,42] corridor | Prism+clipboard@0,0,-10', { tail: 0.8 }],
  ],
  'ep3-open': [
    [['talk garage | Kestrel:carry+box | You', 'talk garage | Vega+slip | You', 'talk corridor | Prism+clipboard'], { recap: true }],
    ['place road | Rigger:cross+fan@5,27 |'],
    ['desk potting | Prism@0,0 Vega@-1.15,-0.1,35 You@1.2,-0.2,-35', { gaps: { 1: 0.6 } }],
    ['over potting | Vega Prism', { gaps: { 1: 0.7, 2: 0.6, 3: 0.8 } }],
    ['two potting | Vega Prism', { gaps: { 1: 0.7 } }],
    ['talk potting | PrismBare+glasses', { gaps: { 1: 0.7 } }],
  ],
  'ep3-1': [
    ['over road | Prism:point You Morris@-2.6,-6.2 | | hedge@0,-1.9 hut@-3.6,-8.6'],
    ['two backstage | Vega Juno:open'],
    ['talk backstage | Juno:open', { gaps: { 0: 2.2 } }],
    [DESK, { cues: [[0, 0, 'theme'], [0, 0, 'applause']] }],
  ],
  'ep3-2': [
    [CONTROL('Vane:perch+soup', 'dog@0.75,-0.55')],
    ['talk road@bridge | Halo:reach', { gaps: { 0: 1.3, 1: 0.6 }, tail: 1.6, cues: [[0, 0.7, 'dark'], [0, 1, 'tap'], [1, 2.9, 'bright']], live: false }],
    ['set[3.6,-0.2,1.45,0,-0.1,1.25,40] road@bridge | You@0.5,0,-25 Halo:leave@-0.6,-1,175 | You@2,-5'],
    [['chase road@bridge || You@0,0', 'set[0,5,6,34,-7,-0.5,48] road@bridge ||| span@-10,34'], { at: [1.7], gaps: { 0: 6 }, tail: 1, cues: [[0, 3, 'span'], [0, 3.8, 'groan'], [0, 6.6, 'thump']] }],
  ],
  'ep3-3': [
    ['place road | Crew+hammer@3.4,27,150 CrewB@2.2,28,-60 |', { cues: [[0, 0.4, 'wrench'], [0, 1.2, 'wrench']] }],
    ['over road | Onyx:open You | You'],
    ['two road | Onyx:open+slip Vega:carry+box | You'],
    ['talk road | Onyx:open+slip | You', { gaps: { 1: 1.3 } }],
    ['two road | Vega:carry+box You Onyx:leave@0.3,-2.6,180 | You@-3,-6'],
  ],
  'ep3-end': [
    ['desk tent | Prism@0,0 Vega@-1.25,-0.1,40 You@1.3,-0.2,-40 | | drum@0.05,0.55', { gaps: { 0: 1, 1: 0.8 } }],
    ['talk tent | Vega+cup', { cues: [[0, 0, 'pour']], gaps: { 1: 0.8 } }],
    [['walk road | Rigger', 'talk road | Sable:open'], { at: [3.4], tail: 5.4, cues: [[0, 0.3, 'steps'], [0, 1.4, 'steps'], [0, 2.5, 'steps']] }],
    ['set[4.2,0.75,1.62,0,0,1.35,32] road | Sable:open Vega+cup@0.15,2.9,180', { gaps: { 0: 1 }, tail: 0.6 }],
    [['two road | Vega Sable:open', 'two road | Vega Sable:open', 'over road | Sable:open Vega', 'over road | Sable:open Vega', 'set[2.3,3.1,1.5,0.1,-0.1,1.28,42] road | Sable:open@0.02,-0.05 Vega:hug@0,0.36,180 You:down@-1.7,1.2,60 Prism:stand@-1.9,-0.7,50'], { gaps: { 0: 1.8, 3: 0.6 }, holds: { 4: 4.2 }, cues: [[4, 0.1, 'thump'], [4, 3, 'click']] }],
    ['set[2.1,0.62,1.98,0,0.05,1.6,34] road | Sable:hug Vega:hug@0.04,0.38,180'],
    ['set[2.5,0.95,1.25,0,0.1,0.95,42] bedroom | Onyx:sit', { tail: 1 }],
  ],
  'ep4-open': [
    [['talk tent | Prism', 'talk road | Onyx:open+slip | You', 'talk road | Sable:open'], { recap: true }],
    ['grid road@grid || Onyx Prism Kestrel Halo Vega You'],
    ['set[4.4,-0.4,1.5,0,0,1.05,42] garage | Sable:reach@0.75,-0.35,150 Vega:open+gauge@-0.55,-0.2,-50 You@-1.6,-0.7,-15 | | bench@0.6,-1.3', { gaps: { 2: 0.6 }, cues: [[0, 0.2, 'wrench']] }],
    ['talk garage | Sable:neck'],
    ['over garage | Sable:point You | | calendar@0,-1.4'],
    ['two garage | Vega+form Sable:open | You', { gaps: { 1: 0.7, 2: 0.8 } }],
    ['over garage | Sable:open Vega+form | | bench@0,-1.6', { holds: { 1: 2.6 }, cues: [[1, 0.4, 'wrench']] }],
    ['talk garage | Sable:down', { gaps: { 0: 1 } }],
    [['set[2.4,-0.5,1.45,-0.9,0.1,1.3,40] garage | You:reach@0,-0.55,180 | | pegs', 'set[4.2,-0.9,0.8,0,0,1.15,42] garage | You:stand+gloves@0.9,-0.6,-30 Vega@-0.9,0,40 | You@2.2,-3.4,20'], { at: [2.6], gaps: { 0: 4.8 }, cues: [[0, 0.8, 'drip'], [0, 2.4, 'drip'], [0, 4, 'drip']] }],
  ],
  'ep4-1': [
    [CONTROL('Vane+slip')],
    [['set[1.5,0.5,1.7,0,0,0.75,44] garage | Vega:lean@0,-0.95 | | straw', 'over garage | Vega+letter You | You'], { cues: [[0, 0.1, 'wrench']], gaps: { 0: 1 } }],
    ['set[4.3,0.4,1.4,-0.4,0,1.15,38] garage | Kestrel:carry+parts@0,-0.9 Vega@-1.05,0.4,130 You@1.2,0.2,-145 | | door@0,-1.7'],
  ],
  'ep4-2': [
    ['over road | Prism+letter You | Prism'],
    ['talk road | Prism+letter | Prism'],
    [[DESK, 'talk studio | Juno+card', 'desk studio | Juno:down'], { holds: { 1: 3.4 }, cues: [[0, 0, 'theme'], [1, 0.8, 'paper']], gaps: { 2: 0.5 } }],
  ],
  'ep4-3': [
    [['over control | Onyx Vane | | adverts', 'over control | Onyx Vane | | adverts', 'over control | Vane Onyx', 'over control | Onyx Vane | | adverts']],
    ['desk control | Vane:sit Onyx@-1.3,0.7,130 | | chair'],
    ['talk control | Onyx:open', { gaps: { 0: 1.5 }, tail: 0.9 }],
    ['two road | Onyx:open You | You'],
  ],
  'ep4-end': [
    ['set[3.6,0.4,1,0,0,0.6,40] road | Onyx:floor@-0.75,0,12 You:floor@0.8,0,-12 | Onyx | kerb'],
    ['set[4.8,-0.5,1.45,0,0,1.1,42] late | Juno:perch@0,1.45 Vega@-1.35,1.7,75 You@1.35,1.75,-75', { cues: [[0, 0, 'hum']] }],
    [[CARD, CORNER, 'talk late | Juno:open+card'], { gaps: { 1: 0.9, 2: 0.7 } }],
    ['over late | Juno:open Vega', { gaps: { 0: 1.8, 1: 1 } }],
    [['talk late | Vega', 'talk late | Juno:open', 'talk late | Juno:down'], { gaps: { 1: 1, 2: 1.6 } }],
    ['low control | Vane:carry+plate', { tail: 0.8 }],
  ],
  'ep5-open': [
    [['set[0.62,0.05,1.5,0,0,1.42,34] garage | | | paper:form', CARD, 'talk control | Onyx:open'], { recap: true }],
    ['place road@bridge ||| gap@-9.5,34,180'],
    ['two control | Vane+pot Vega:sit | | chair@-0.52,0', { gaps: { 1: 0.7 } }],
    ['over control | Vega:sit@0.35,0 Vane@-0.05,1.6 | | chair@0.35,0 cookies@0.45,0.8', { gaps: { 1: 0.7, 2: 0.6 } }],
    ['talk control | Vega:sit | | chair', { gaps: { 0: 2 }, tail: 0.6 }],
  ],
  'ep5-1': [
    ['set[3.3,0.35,0.95,0,0,0.6,40] garage | Sable:floor+tape@-0.5,0,12 You:floor@0.55,0,-12 | You@0,-1.35,90', { gaps: { 1: 0.6 } }],
    ['set[2.5,0.95,1.1,-0.9,-0.1,1.12,42] garage | Sable:floor@0.6,1,200 Vega:open@-0.2,-0.9 You:floor@1.5,0.7,215 | | door@-0.2,-1.8'],
    ['talk garage | Vega:down+gauge | You'],
  ],
  'ep5-2': [
    ['walk road | Kestrel:walk Halo:walk+shovel | | sled@-1.15', { cues: [[0, 0.2, 'steps'], [0, 1.6, 'steps'], [0, 3, 'steps']], gaps: { 2: 0.5 } }],
    ['set[3,-0.45,1.6,0,0,1.55,38] road | Halo:reach+slip@0.45,0,-60 Kestrel:open@-0.5,0,70', { gaps: { 0: 1 } }],
    ['set[2.9,0.5,1.35,-6,-0.6,1.75,42] road ||| post@0.15,0', { tail: 6, bigAt: 3, cues: [[0, 2.2, 'bird'], [0, 3, 'hill'], [0, 3.4, 'thump']] }],
    ['two road | KestrelSnow HaloSnow', { gaps: { 0: 1.4 } }],
  ],
  'ep5-3': [
    ['over road@infield | Vega You | | board:tbc@0,-5'],
    ['talk road@infield | Vega | | board:tbc@0.4,-5'],
    [['two road@infield | Vega:down You', 'two road@infield | Vega You:reach+gauge'], { holds: { 1: 3.4 } }],
    ['set[4.6,0.9,1.35,0,0,1.1,42] road@infield | Vega:crouch+gauge@0.1,0.5,-150 You@1.35,-0.1,-40 | You@-0.7,-1.5,60', { gaps: { 1: 0.7 } }],
    ['face road@grid || You Vega | sheets@0,-7'],
  ],
  'ep5-end': [
    ['two stage | Vega:open+bouquet You', { cues: [[0, 0, 'applause']], live: false }],
    ['set[3.7,-0.6,1.5,0,0,1.2,40] control | Vane:sit Pell+slip@-0.85,-0.65 | | chair', { gaps: { 1: 0.8 } }],
    ['desk control | Vane:sit | | chair', { gaps: { 0: 2.2, 1: 1 } }],
    ['talk control | Pell', { gaps: { 1: 0.7 } }],
    [[DESK, 'desk studio | Juno:lean', DESK], { holds: { 1: 2.6 }, cues: [[1, 0.2, 'paper']], tail: 0.8 }],
  ],
  'ep6-open': [
    [['talk road | Kestrel:sit+apple | Kestrel@0,-2.75', 'talk garage | Vega:down | You', 'talk control | Pell'], { recap: true }],
    ['place road'],
    [['set[3.3,0.1,4.1,-0.2,0,0.95,46] cargo | Sable:point@0,-0.95 Kestrel@-1.5,-0.55,60 Vega@1.35,-0.75,-50 Prism@-1.3,0.65,120 Halo@1.35,0.45,-110 You@0,1.05,180 | | table', 'over cargo | Kestrel:open Sable', 'over cargo | Sable:open Kestrel:open', 'over cargo | Kestrel:open Sable']],
    [['set[3.6,0.1,1.6,-0.8,-0.15,1.4,42] cargo | Onyx:open+sandwich@-0.25,-1 Sable:open@0.95,1.3,195 | | door@-0.25,-1.9', 'over cargo | Sable:open Onyx:open', 'over cargo | Onyx:open+sandwich Sable:open'], { gaps: { 0: 2.4, 1: 0.8, 2: 0.6 } }],
    ['set[3.9,0.3,1.45,0,0,0.95,42] cargo | Onyx:sit+sandwich@0,-0.75 Kestrel:sit@-0.85,-0.75 Halo:sit@0.85,-0.75 Vega:sit@1.6,0.1,-70 Sable:sit@-1.6,0.1,70 | | table bench@0,-1.6', { gaps: { 0: 1, 2: 0.7 } }],
    ['set[2,0.35,1.75,-0.4,0,1.15,38] cargo | Prism:lean@0,-0.75 Halo@0.9,-1.1 | | table:note'],
  ],
  'ep6-1': [
    ['low road@grid | Prism:reach+cards Kestrel:open@-0.95,-0.25,55 Halo@1.1,-0.7 | Kestrel Halo', { gaps: { 1: 0.4 } }],
    [['chase road || You@0,0 Prism@1.8,7 Kestrel@-1.7,13 Halo@1.7,19 Onyx@-1.6,26', 'side road || Halo@-1.2,0 You@-4.4,-5 Vega@-4,7', 'set[5.6,2.4,2.6,0,0.1,4.1,42] road | SableSuit:hang@0,0 | | arch'], { even: true, tail: 1.6 }],
  ],
  'ep6-2': [
    [[DESK, 'talk studio | Juno+card'], { cues: [[0, 0, 'theme']], gaps: { 1: 0.8 } }],
    ['two road@nine | Sable:open Vega | | patch barrier@-0.6,-1.4 jar@-0.35,-1.05', { gaps: { 0: 1, 1: 0.7 } }],
    ['talk road@nine | Sable:open | | barrier@-0.6,-1.4', { gaps: { 1: 1.4 }, tail: 0.6 }],
    [['set[4.6,-0.6,1.2,0,0,0.65,42] road@nine | Sable:crouch Vega@-1.2,-1.9,-15 | | patch barrier@-0.6,-1.4 jar@-0.35,-1.05', 'set[4.6,-0.6,1.2,0,0,0.75,42] road@nine | Sable:crouch Vega@-0.75,0 | | patch barrier@-0.6,-1.4 jar@0.55,-1.05'], { gaps: { 0: 1 }, holds: { 1: 3 } }],
    ['set[2,0.5,1.12,0.1,0,1.02,42] ceiling | Halo:crouch+light', { gaps: { 1: 0.4, 3: 0.4 } }],
  ],
  'ep6-3': [
    ['set[3.4,1.3,0.5,0,0.1,0.55,40] cargo | Kestrel:lie@0.4,0.55 | You@0,-1,90', { gaps: { 0: 1.8, 1: 0.8 }, cues: [[0, 0.3, 'tap'], [0, 0.8, 'tap'], [0, 1.3, 'tap']] }],
    [['two cargo | Vega Kestrel:open | You', 'two cargo | Vega Kestrel:open | You', 'over cargo | Vega Kestrel:open', 'over cargo | Sable:open Vega', 'over cargo | Vega Sable:open']],
    [['set[1.9,0.6,1.08,0.1,0,1.06,40] ceiling | Halo:crouch+light', 'set[1.6,0.25,1.05,0.1,0,1.08,38] ceiling | Halo:crouch+light', 'set[1.4,-0.3,1.02,0.1,0,1.1,38] ceiling | Halo:crouch+light'], { gaps: { 0: 0.8, 1: 1.2, 2: 1.2 } }],
    ['over cargo | Vega You | You'],
    [['set[2.4,-0.5,1.45,-0.9,0.1,1.3,40] cargo | You:reach@0,-0.55,180 | | pegs', 'set[0.75,1.0,1.2,0.05,0,1.12,40] cabin | You:drive', 'talk cargo | Vega'], { at: [2.4, 5], gaps: { 0: 5.4, 1: 0.8 }, cues: [[0, 3, 'creak']] }],
    ['over road@grid | Onyx:lean You | You'],
    [['desk studio | Juno:open+slip', 'face road@grid || Onyx You'], { cues: [[0, 0.1, 'tear']], even: true, tail: 0.5, live: true }],
  ],
  'ep6-end': [
    [['chase road || You@0.8,0 Onyx@-1.5,-1.4', 'side road || You@-1.1,0 Onyx@-3.6,-3.3'], { holds: { 1: 2.4 } }],
    ['set[3.1,0.7,1.7,-1,-0.15,1.25,40] control | Pell:sit@-0.3,-0.35,180 Vane:stand@0.55,0.75,195 | | console:big@0,-1.3 chair@-0.3,-0.35,180', { gaps: { 1: 0.5, 2: 0.7, 3: 0.4 } }],
    [['talk control | Vane', 'set[3.3,0.75,1.6,-0.2,0,1.32,42] control | Pell:sit@-0.45,0 Vane:reach@0.45,-0.1,-20 | | console:front@0,0.75 chair@-0.45,0', 'set[0.75,0.15,1.35,0,0,0.92,34] control | | | button'], { at: [3.2, 6.2], gaps: { 0: 1.6 }, holds: { 1: 5.4 }, cues: [[1, 4.4, 'click']] }],
    ['set[1.35,0.55,1.05,0.5,0.17,0.88,34] ceiling | Halo:crouch+plug', { tail: 3.8, cues: [[0, 1.2, 'click']] }],
    ['post road@nine | Grace+stick@6.6,-17 | You@-0.4,0 Onyx@1.9,-1.5 | barrier@5.4,-15.8', { roll: [-150, 38], gaps: { 0: 4.3 }, tail: 0.5 }],
    [['front road@line || You@0.7,0 Onyx@-1.7,-3.4', 'set[7.5,1.2,1.3,0,3.4,1.35,42] road@line | Grace:wave+flag@4.4,0.4,-20 | You:drive@-1.4,-150 Onyx:drive@-4,-153.6'], { at: [3.4], roll: [0, 38], cues: [[0, 0.4, 'applause']], gaps: { 0: 0.8 } }],
    ['two stage | Juno:gasp+mic You:reach', { clock: [60, 60], cues: [[0, 0, 'applause']] }],
    [['walk stage | Sable:walk Kestrel:hug@-2.2,-3,60 Guard@-2.9,-2.6,-110 | | door@-1.4,-3.8', 'desk stage | Sable:open+mic Juno:gasp@-1.25,-0.6,30 You@1.35,-0.6,-30'], { at: [3], tail: 5.4, clock: [60, 60], cues: [[0, 1.6, 'gasp']] }],
    [CONTROL('Vane'), { gaps: { 0: 1.4 }, tail: 0.6, clock: [60, 59] }],
    ['talk stage | Sable:open+mic', { gaps: { 0: 1, 1: 0.8 }, clock: [58, 40] }],
    [['crew stage | Kestrel:carry+box Prism+letter Sable:open Vega You', 'talk stage | Prism+letter'], { clock: [39, 26] }],
    ['set[3.6,-0.7,0.9,0,0.1,1.3,42] control | Vane:ear@0.35,0,-12 Pell:sit@-0.6,0,25 | | chair@-0.6,0,25', { clock: [24, 18] }],
    ['talk stage | Juno:ear', { gaps: { 0: 2.4 }, tail: 0.9, clock: [18, 16] }],
    ['desk stage | Juno:open+card Sable:open@-1.15,-0.1,40', { clock: [16, 10], gaps: { 0: 1 } }],
    ['over stage | Sable:open Juno:open', { clock: [9, 5], gaps: { 0: 1.6, 2: 0.7 } }],
    [['two stage | Sable:open Juno:open', 'over stage | Juno:open Sable:open', 'set[2.4,3,1.5,0.1,0,1.3,36] stage | Juno:open@0.02,-0.05 Sable:hug@0,0.36,180'], { clock: [4, 0], gaps: { 0: 1, 1: 1.2 }, holds: { 2: 3.6 } }],
    [['desk control | Vane | | chair@-1.15,0.35,155 console:sable@0,-1.6', 'talk control | Vane'], { gaps: { 0: 1.2, 1: 1 }, tail: 0.8 }],
    ['two stage | Prism:reach+letter Onyx:open | | chairs@1.6,-2.2', { gaps: { 1: 0.6, 2: 0.7 }, live: false }],
    [['set[2.6,-0.5,1.5,0,0,1.4,34] stage | Onyx:down@0,0,175', 'talk stage | Onyx'], { at: [2.4], gaps: { 0: 3 }, live: false }],
    [['set[6.3,0.3,1.35,0,0,0.98,46] stage | Juno:open@0,0.3 You@0.85,0 Vega@-0.9,0 Sable:open@1.7,-0.1 Onyx:open@-1.8,-0.1 Kestrel:open@2.6,0 Prism@-2.6,0 Halo@3.4,-0.1 | | trophy@0,1.35', 'set[2,0.14,1.1,0,0,1.0,34] stage | | | trophy:plate@0,0.1', 'talk stage | Juno:open'], { holds: { 1: 4.2 }, live: false }],
    [`${NIGHT} | You@1.5,-0.75,200 Vega:reach@0.75,-0.8,170 Sable:open@-0.4,-0.3,20 Kestrel:floor+noodles@-1.5,0.3,30 Prism:floor@-0.7,0.9,40 Halo:floor+noodles@0.9,0.9,-30 Onyx:floor@-2.2,-0.5,50 Juno:floor@2,0.6,-60 | | pegs:tbc door:frame@0,4.4`, { gaps: { 0: 2.4, 1: 0.8 }, tail: 1 }],
    ['set[4.2,-0.6,1.5,-8,0,1.6,40] empty | | | screen console@0,-1.6', { gaps: { 0: 7.5, 1: 0.8 }, tail: 2.4, bigAt: 1.5, cues: [[0, 1.2, 'ring'], [0, 3.6, 'ring'], [0, 6, 'ring'], [0, 7.2, 'beep']] }],
  ],
};

export const SCENES: Scene[] = Object.entries(script.scenes as Record<string, Written[]>).map(([id, shots]) => {
  const film = FILM[id];
  if (film?.length !== shots.length) throw new Error(`${id} has ${shots.length} shots in the script and ${film?.length ?? 0} set-ups`);
  const title = shots.find((x) => x.title)?.title?.split(': ');
  return { id, title: title && { over: title[0]!, name: title[1]! }, shots: shots.map((x, i) => ({ ...x, ...film[i]![1], views: [film[i]![0]].flat().map(view) })) };
});
const byId = new Map(SCENES.map((x) => [x.id, x]));
export const SCENE_IDS: ReadonlySet<string> = new Set(byId.keys());
export const openingOf = (episode: number): Scene => byId.get(`ep${episode + 1}-open`)!;
export const beforeEvent = (event: string): Scene => byId.get(`ep${event}`)!;
/** Played after the first star in an episode's main event. */
export const afterEpisode = (episode: number): Scene => byId.get(`ep${episode + 1}-end`)!;

/** File name of the nth line of a shot, both counted from 0. */
export const clipOf = (scene: string, shot: number, line: number): string => `${scene}-${shot + 1}-${line + 1}`;
const SPOKEN = voiceLines as Record<string, { seconds: number }>;
export const spokenSeconds = (clip: string, says: string): number => SPOKEN[clip]?.seconds ?? says.split(' ').length / 2.8;

/** One stretch of a shot: a silence and then a line, or a silence on its own. Times are seconds from the start of the shot. */
export interface Step { start: number; from: number; end: number; line?: Line; clip?: string }
export interface Timing { steps: Step[]; cuts: number[]; cues: { t: number; what: string }[]; total: number }
export function timing(scene: string, shot: Shot, index: number): Timing {
  let t = 0, n = 0;
  const steps = shot.beats.map((b, i): Step => {
    const start = t;
    if (!b.says) { t += shot.holds?.[i] ?? 2.4; return { start, from: t, end: t }; }
    const clip = clipOf(scene, index, n++), from = start + (shot.gaps?.[i] ?? (i ? 0.25 : 0.4));
    t = from + spokenSeconds(clip, b.says) + 0.4;
    return { start, from, end: t, clip, line: b as Line };
  });
  const total = t + (shot.tail ?? 0.2), { views } = shot;
  const cuts = views.map((_, i) => (i === 0 ? 0 : shot.at ? shot.at[i - 1]! : !shot.even && views.length === steps.length ? steps[i]!.start : (total * i) / views.length));
  return { steps, cuts, total, cues: (shot.cues ?? []).map(([beat, after, what]) => ({ t: (steps[beat]?.start ?? 0) + after, what })).sort((a, b) => a.t - b.t) };
}

/** The red badge is on for what the audience at home can see. */
export function onAir(shot: Shot, v: View): boolean {
  if (shot.live !== undefined) return shot.live;
  if (shot.recap || shot.big === 'NEXT TIME' && v.at !== 'studio') return false;
  return v.at === 'studio' || v.at === 'stage' || v.at === 'road' && shot.beats.some((b) => b.who === 'Juno' && b.how?.startsWith('voice-over'));
}
