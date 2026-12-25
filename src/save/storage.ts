import { CARS, type CarId } from '../data/cars';
import { SCENES } from '../data/scenes';
import { STORY_EVENTS, type StoryProgress } from '../data/story';
import { TRACKS, type TrackId } from '../data/tracks';
import { DAMAGE_LEVELS, type DamageLevel, type Difficulty } from '../data/tuning';
import { standardKeys, validKeys, type KeyMap } from '../input/keys';
import { PAD_ACTIONS, type PadBinding, type PadMapping } from '../input/types';

export const KEY = 'overdrive.v1';

export interface Settings {
  master: number; music: number; effects: number;
  quality: 'auto' | 'low' | 'medium' | 'high';
  shake: boolean; vibration: boolean; units: 'kmh' | 'mph';
  damage: DamageLevel;
  /** The whole track, or a close view that turns with the player. */
  miniMap: 'track' | 'turn';
}
export interface Ghost { car: CarId; lap: number; /** x, z in 5 cm and yaw in mrad, delta-coded at 15 Hz. */ data: number[] }
export interface TrackRecord { lap: number; car: CarId; ghost: Ghost | null }
export interface SaveData {
  version: 1;
  settings: Settings;
  records: Partial<Record<TrackId, TrackRecord>>;
  pads: Record<string, PadMapping>;
  keys: KeyMap;
  last: { track: TrackId; car: CarId; difficulty: Difficulty };
  story: StoryProgress;
  /** Cutscenes already played. */
  seen: string[];
}

export const defaults = (): SaveData => ({
  version: 1,
  settings: { master: 0.8, music: 0.6, effects: 0.8, quality: 'auto', shake: true, vibration: true, units: 'kmh', damage: 'light', miniMap: 'track' },
  records: {}, pads: {}, keys: standardKeys(),
  last: { track: 'neon-city', car: 'zenra', difficulty: 50 },
  story: {}, seen: [],
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(v: unknown, all: readonly T[], or: T): T => (all.includes(v as T) ? (v as T) : or);
const unit = (v: unknown, or: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : or);
/** Older saves stored a name. */
const strength = (v: unknown, or: number) => (typeof v === 'number' && v >= 0 && v <= 100 ? Math.round(v) : v === 'easy' ? 25 : v === 'normal' ? 50 : v === 'hard' ? 75 : or);
const flag = (v: unknown, or: boolean) => (typeof v === 'boolean' ? v : or);
const carIds = CARS.map((c) => c.id), trackIds = TRACKS.map((t) => t.id);

function binding(v: unknown): v is PadBinding {
  return isObject(v) && (v.type === 'button' || v.type === 'axis') && Number.isInteger(v.index) && (v.index as number) >= 0 && (v.index as number) < 64
    && (v.type === 'button' || v.dir === 1 || v.dir === -1);
}

/** Keeps whatever is valid and replaces the rest with defaults. Never throws. */
export function validate(raw: unknown): SaveData {
  const d = defaults();
  if (!isObject(raw) || raw.version !== 1) return d;
  const s = isObject(raw.settings) ? raw.settings : {}, o = d.settings;
  d.settings = {
    master: unit(s.master, o.master), music: unit(s.music, o.music), effects: unit(s.effects, o.effects),
    quality: oneOf(s.quality, ['auto', 'low', 'medium', 'high'], o.quality),
    shake: flag(s.shake, o.shake), vibration: flag(s.vibration, o.vibration), units: oneOf(s.units, ['kmh', 'mph'], o.units), damage: oneOf(s.damage, DAMAGE_LEVELS, o.damage),
    miniMap: oneOf(s.miniMap, ['track', 'turn'], o.miniMap),
  };
  if (isObject(raw.records)) for (const id of trackIds) {
    const r = raw.records[id];
    if (!isObject(r) || typeof r.lap !== 'number' || !(r.lap > 5 && r.lap < 3600) || !carIds.includes(r.car as CarId)) continue;
    const g = r.ghost;
    const good = isObject(g) && carIds.includes(g.car as CarId) && typeof g.lap === 'number' && Array.isArray(g.data)
      && g.data.length >= 6 && g.data.length % 3 === 0 && g.data.length < 30000 && g.data.every((n) => Number.isFinite(n));
    d.records[id] = { lap: r.lap, car: r.car as CarId, ghost: good ? (g as unknown as Ghost) : null };
  }
  d.keys = validKeys(raw.keys) ?? d.keys;
  if (isObject(raw.pads)) for (const [id, m] of Object.entries(raw.pads).slice(0, 12)) {
    if (isObject(m) && PAD_ACTIONS.every((a) => binding(m[a]))) d.pads[id] = m as unknown as PadMapping;
  }
  if (isObject(raw.story)) for (const { id } of STORY_EVENTS) {
    const n = raw.story[id];
    if (n === 1 || n === 2 || n === 3) d.story[id] = n;
  }
  if (Array.isArray(raw.seen)) d.seen = SCENES.map((x) => x.id).filter((id) => (raw.seen as unknown[]).includes(id));
  if (isObject(raw.last)) {
    d.last = {
      track: oneOf(raw.last.track, trackIds, d.last.track), car: oneOf(raw.last.car, carIds, d.last.car),
      difficulty: strength(raw.last.difficulty, d.last.difficulty),
    };
  }
  return d;
}

export class Store {
  data: SaveData;
  constructor() {
    let raw: unknown = null;
    try {
      raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch { /* blocked or corrupt: start fresh */ }
    this.data = validate(raw);
  }

  save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch { /* full or blocked: keep playing */ }
  }

  /** Records a lap if it beats the stored one. */
  submitLap(track: TrackId, car: CarId, lap: number, ghost: Ghost | null): boolean {
    const old = this.data.records[track];
    if (old && old.lap <= lap) return false;
    this.data.records[track] = { lap, car, ghost };
    this.save();
    return true;
  }
}
