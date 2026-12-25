import type { Recording } from '../speech';
import { phraseAt } from '../speech';

/**
 * The language cutscenes are directed in. A shot is one or more takes, and a take is a list of things that happen:
 *
 *   L1"Hello, hello"/0.4 Juno r=up l=up face=grin      from the word "Hello" in the first line, taking 0.4 s
 *   0~E cam at=0,1.5,2 to=0,1.4,0                      from the start to the end of the shot
 *
 * When:  a number is seconds from the start of the shot. L2 is the start of the second line, L2$ its end, L2< the start of the silence before it,
 *        L2"some words" the moment they are said, L2"some words"$ the moment they are over, E the end of the shot. Each can have +0.5 or -0.5 after it.
 *        A~B lasts from A to B, A/0.8 lasts 0.8 seconds, and A alone takes each action's usual time.
 * Who:   a person by name, #prop, @Car, or cam, light, music, sfx, fx, text.
 * Axes:  as seen by a camera that faces the set: x to the right, y up, z toward the camera. Turned by degrees: 0 faces the camera, 90 the right of the picture.
 *        A place is x,y,z for cameras, props and hands, and x,z,turn for people and cars.
 * Somebody or something is in a take once it has a place there (at=).
 */
export const PLACES = ['road', 'studio', 'late', 'garage', 'potting', 'tent', 'cargo', 'control', 'empty', 'stage', 'corridor', 'backstage', 'bedroom', 'truck', 'cabin', 'ceiling'] as const;
export type Place = (typeof PLACES)[number];
export const POSES = ['stand', 'sit', 'perch', 'floor', 'huddle', 'crouch', 'kneel', 'lie', 'prone', 'drive', 'lean', 'bow', 'back', 'hang', 'slump', 'tall', 'climb'] as const;
export type Pose = (typeof POSES)[number];
export const FACES = ['calm', 'smile', 'grin', 'tv', 'frown', 'worry', 'sad', 'cry', 'shock', 'angry', 'tired', 'squint', 'tight', 'shut', 'smirk', 'kind', 'blank', 'fear', 'strain', 'chew', 'proud'] as const;
export type Face = (typeof FACES)[number];
/** Where a hand goes, measured on the body. */
export const HANDS = ['rest', 'hip', 'chest', 'open', 'offer', 'high', 'up', 'out', 'fold', 'mouth', 'ear', 'face', 'eyes', 'head', 'point', 'pointup', 'wheel', 'top', 'desk', 'knee', 'lap', 'pocket', 'back', 'neck', 'behind', 'read', 'show', 'low', 'shoulder', 'cross', 'hug', 'down', 'side', 'strap', 'belly', 'near', 'eat'] as const;
export type Hand = (typeof HANDS)[number];
export const GRIPS = ['loose', 'flat', 'fist', 'point', 'grip', 'spread', 'two'] as const;
export type Grip = (typeof GRIPS)[number];
/** Small movements that come and go by themselves, and how long each usually takes. */
export const GESTURES = {
  nod: 0.7, nods: 1.4, bigNod: 1, shake: 0.9, tinyShake: 0.5, shrug: 0.9, sigh: 1.6, breath: 1.4, wink: 0.55, blink: 0.22, slowBlink: 0.7, flinch: 0.45, laugh: 1.1, snort: 0.5, sob: 2, tremble: 2, jolt: 0.35, tilt: 1.2, bounce: 0.9, tap: 2,
  sway: 2, twoTaps: 0.7, pat: 0.8, lips: 1.2, chew: 1.4, stumble: 0.7, recoil: 0.6, kneesBend: 1, swallow: 0.6, scrub: 1.4, wave: 1.6, pull: 0.6, lookAround: 2.4, faceDown: 1.5, stagger: 0.9, kick: 0.6, wipe: 1.2, stir: 1.4, wind: 1.2, count: 1,
} as const;
export type Gesture = keyof typeof GESTURES;
/** Commands with a value, for each kind of subject. */
export const COMMANDS = {
  /** `go` walks, `move` slides. `on` rides in a car, or stands on whatever moves. `talk` moves the mouth without a line. */
  person: ['at', 'go', 'move', 'on', 'turn', 'face', 'look', 'eyes', 'r', 'l', 'both', 'hold', 'holdl', 'grip', 'gripl', 'wear', 'off', 'mood', 'lift', 'vis', 'talk'],
  prop: ['at', 'go', 'arc', 'on', 'rot', 'k', 'vis', 'scale', 'say'],
  car: ['at', 'go', 'k', 'vis', 'lights', 'rev', 'y', 'steer', 'spin'],
  cam: ['at', 'to', 'f', 'roll', 'focus', 'blur', 'shake', 'ease', 'hand'],
  /** `is` fades to another of the lights in render/stage/lights.ts. `lamp` and `second` move the two small lights. */
  light: ['is', 'dim', 'lamp', 'second'],
  music: ['play', 'level'], sfx: [],
  /** Fades to a colour, and tricks of the picture, from 0 to 1. `at` is where the next burst goes off. */
  fx: ['black', 'white', 'grain', 'green', 'tear', 'grey', 'at', 'size', 'speed', 'freeze'],
  text: ['big', 'title', 'plate', 'live', 'clock', 'caption', 'logo', 'tip'],
} as const;
export const ORDERS = { person: ['drop', 'dropl', 'mute'], prop: [], car: ['boom', 'flare'], cam: [], light: [], music: [], sfx: [], fx: ['boom', 'firework', 'dust', 'sparks', 'smoke', 'snow', 'steam', 'splash'], text: [] } as const;
export type Kind = keyof typeof COMMANDS;
export const THEMES = ['drive', 'drums', 'studio', 'bay', 'bayoff', 'bay2', 'band', 'none'] as const;
export type Theme = (typeof THEMES)[number];
export const SOUNDS = [
  'applause', 'cheer', 'gasp', 'murmur', 'static', 'click', 'clunk', 'tap', 'taps', 'paper', 'tear', 'wrench', 'ratchet', 'dog', 'ring', 'beep', 'buzz', 'drip', 'steps', 'step', 'thump', 'groan', 'creak', 'hose', 'pour', 'hum', 'humup', 'bird', 'boom', 'bang', 'door', 'gravel', 'wind',
  'whoosh', 'skid', 'crunch', 'glass', 'clink', 'slurp', 'crackle', 'squeak', 'tick', 'ping', 'laugh', 'breath', 'sniff', 'swish', 'rumble', 'fire', 'horn', 'power', 'zip', 'pass',
] as const;
export type Sound = (typeof SOUNDS)[number];
export const kindOfSubject = (who: string): Kind => (who[0] === '#' ? 'prop' : who[0] === '@' ? 'car' : (['cam', 'light', 'music', 'sfx', 'fx', 'text'] as const).find((x) => x === who) ?? 'person');
/** What is wrong with a direction, or nothing. */
export function fault({ who, acts }: Entry): string {
  const kind = kindOfSubject(who), one = (list: readonly string[], x: string) => (list.includes(x) ? '' : `${who} has no "${x}"`);
  if (!acts.length) return `${who} does nothing`;
  for (const { verb, arg } of acts) {
    const known = arg ? COMMANDS[kind] as readonly string[] : [...ORDERS[kind], ...(kind === 'person' ? [...POSES, ...Object.keys(GESTURES)] : kind === 'sfx' ? SOUNDS : [])];
    let bad = one(known, verb);
    if (!bad && kind === 'person') {
      if (verb === 'face') bad = one(FACES, arg);
      if (verb === 'grip' || verb === 'gripl') bad = one(GRIPS, arg);
      if (['r', 'l', 'both'].includes(verb) && /^[a-z]+$/.test(arg)) bad = one(HANDS, arg);
    }
    if (kind === 'music' && verb === 'play') bad = one(THEMES, arg);
    if (bad) return bad;
  }
  return '';
}

export interface Act { verb: string; arg: string }
export interface Entry { when: string; until?: string; lasts?: number; who: string; acts: Act[]; source: string }
export interface Take {
  set: Place;
  /** A named part of the track, for takes on the road. */
  spot?: string;
  /** When this take begins, if it is not the first. */
  at?: string;
  light?: string;
  /** Metres a second. The whole take travels along the road, with its cars and its camera. */
  drive?: number;
  /** Seen from outside, so no wall is taken away for the camera. */
  outside?: boolean;
  /** A look over the whole picture. */
  grade?: 'last' | 'clip';
  play: string;
}
export interface Plan {
  /** Seconds of silence before a line, by its number. */
  gap?: Record<number, number>;
  /** Seconds after the last line, or the length of a shot without any. */
  tail?: number;
  /** The Minute, as [when, number on the clock], counting in between. */
  clock?: [when: string, shows: number][];
  live?: boolean;
  takes: Take[];
}
/** One shot: how it is timed, then what happens. */
export const shot = (how: Omit<Plan, 'takes'>, ...takes: Take[]): Plan => ({ ...how, takes });

const LINE = /^((?:L\d+(?:"[^"]*"\$?|[$<])?|E|\d+(?:\.\d+)?)(?:[+-]\d+(?:\.\d+)?)?)(?:~((?:L\d+(?:"[^"]*"\$?|[$<])?|E|\d+(?:\.\d+)?)(?:[+-]\d+(?:\.\d+)?)?)|\/(\d+(?:\.\d+)?))?\s+([#@]?\w+)\s*(.*)$/;
export function read(play: string): Entry[] {
  return play.split('\n').map((l) => l.replace(/\s*\/\/.*$/, '').trim()).filter(Boolean).map((source) => {
    const m = LINE.exec(source);
    if (!m) throw new Error(`Cannot read "${source}"`);
    // A value in quotes may have spaces in it.
    const acts = (m[5]!.match(/\w+="[^"]*"|\S+/g) ?? []).map((x) => { const i = x.indexOf('='); return i < 0 ? { verb: x, arg: '' } : { verb: x.slice(0, i), arg: x.slice(i + 1).replace(/^"|"$/g, '') }; });
    return { when: m[1]!, until: m[2], lasts: m[3] ? Number(m[3]) : undefined, who: m[4]!, acts, source };
  });
}

/** One line of a shot on the clock: silence from `start`, then speech until `spoken`, over at `end`. */
export interface Step { start: number; from: number; spoken: number; end: number; clip: string; says: string; parts: [number, number][] }
export function moment(when: string, steps: Step[], total: number): number {
  const m = /^(?:L(\d+)(?:"([^"]*)"(\$)?|([$<]))?|(E)|(\d+(?:\.\d+)?))([+-]\d+(?:\.\d+)?)?$/.exec(when)!, plus = Number(m[7] ?? 0);
  if (m[5]) return total + plus;
  if (m[6]) return Number(m[6]) + plus;
  const s = steps[Number(m[1]) - 1];
  if (!s) throw new Error(`There is no line ${m[1]} for "${when}"`);
  if (m[2] === undefined) return (m[4] === '$' ? s.spoken : m[4] === '<' ? s.start : s.from) + plus;
  const at = phraseAt(s.says, m[2], s.parts);
  if (!at) throw new Error(`"${m[2]}" is not in "${s.says}"`);
  return s.from + at[m[3] ? 1 : 0] + plus;
}
export interface Happening { t: number; /** Seconds, or null for as long as such a thing usually takes. */ dur: number | null; who: string; acts: Act[]; source: string }
export interface Stage { from: number; take: Take; events: Happening[] }
export interface Timing { steps: Step[]; total: number; stages: Stage[]; clock: [number, number][] }

export function time(clips: string[], says: string[], recorded: (clip: string, says: string) => Pick<Recording, 'seconds' | 'parts'>, plan: Plan): Timing {
  let t = 0;
  const steps = says.map((s, i): Step => {
    const r = recorded(clips[i]!, s), start = t, from = t + (plan.gap?.[i + 1] ?? (i ? 0.35 : 0.5)), spoken = from + (r.parts.at(-1)?.[1] ?? 0);
    t = Math.max(from + r.seconds, spoken) + 0.1;
    return { start, from, spoken, end: t, clip: clips[i]!, says: s, parts: r.parts };
  });
  const total = t + (plan.tail ?? 0.4), stages = plan.takes.map((take): Stage => {
    const from = take.at ? moment(take.at, steps, total) : 0;
    const events = read(take.play).map(({ when, until, lasts, who, acts, source }): Happening => {
      const at = moment(when, steps, total);
      return { t: at, dur: until ? Math.max(0, moment(until, steps, total) - at) : lasts ?? null, who, acts, source };
    });
    return { from, take, events: events.map((e, i) => [e, i] as const).sort(([a, i], [b, j]) => a.t - b.t || i - j).map(([e]) => e) };
  });
  // What was playing goes on playing over a cut, also for somebody who skips straight to the later take.
  stages.forEach((s, i) => {
    const before = stages.slice(0, i).flatMap((x) => x.events).filter((e) => e.who === 'music' && e.t <= s.from);
    const acts = ['play', 'level'].flatMap((verb) => before.flatMap((e) => e.acts).filter((a) => a.verb === verb).slice(-1));
    if (acts.length) s.events.unshift({ t: s.from, dur: null, who: 'music', acts, source: 'still playing' });
  });
  return { steps, total, stages, clock: (plan.clock ?? []).map(([w, n]) => [moment(w, steps, total), n]) };
}
