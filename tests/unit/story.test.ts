import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import voiceLines from '../../src/data/voiceLines.json';
import { CARS } from '../../src/data/cars';
import { DRIVER_CARS, EPISODES, episodeOpen, eventOpen, hotLapTargets, KNOCKOUT, STORY_EVENTS, starsFor, storyCars, storyStrength, type StoryProgress } from '../../src/data/story';
import { afterEpisode, beforeEvent, CAST, clipOf, openingOf, PEOPLE_CAMS, SCENES, shotSeconds } from '../../src/data/scenes';
import { trackById, TRACKS } from '../../src/data/tracks';
import { SIM_DT } from '../../src/data/tuning';
import { validate } from '../../src/save/storage';
import { idleInput } from '../../src/sim/car';
import { Race, RIVAL_NAMES } from '../../src/sim/race';

const idle = idleInput();
const field = RIVAL_NAMES.map((name) => ({ name, car: DRIVER_CARS[name]! }));
const run = (race: Race, limit = 400) => { race.start(); for (let t = 0; t < limit && race.phase !== 'finished'; t += SIM_DT) race.step(SIM_DT, idle); return race; };

describe('knockout', () => {
  it('cuts the last car on time, in order, until one is left', () => {
    const race = new Race({ track: TRACKS[0]!, mode: 'race', playerCar: 'zenra', difficulty: 50, seed: 1, bot: true, field, knockout: KNOCKOUT });
    race.start();
    const cuts: number[] = [];
    for (let t = 0; t < 200 && race.phase !== 'finished'; t += SIM_DT) {
      const before = race.lastOut, last = race.order[race.running - 1]!;
      race.step(SIM_DT, idle);
      if (race.lastOut === before) continue;
      cuts.push(race.time);
      expect(race.lastOut!.position).toBe(race.running + 1);
      expect([last, race.order[race.running]]).toContain(race.lastOut);
    }
    expect(race.phase).toBe('finished');
    cuts.forEach((t, i) => expect(t).toBeCloseTo(KNOCKOUT.first + i * KNOCKOUT.every, 1));
    if (race.player.outAt === 0) expect(race.player.position).toBe(1);
    race.order.slice(race.running).reduce((a, r) => { expect(r.outAt).toBeLessThan(a); return r.outAt; }, Infinity);
  });
  it('sends home a player who never moves, first', () => {
    const race = run(new Race({ track: TRACKS[0]!, mode: 'race', playerCar: 'zenra', difficulty: 0, seed: 1, field, knockout: KNOCKOUT }));
    expect(race.player.position).toBe(6);
    expect(race.time).toBeCloseTo(KNOCKOUT.first, 1);
  });
  it('lets cars drive through the place where another went out', () => {
    const race = new Race({ track: TRACKS[0]!, mode: 'race', playerCar: 'zenra', difficulty: 50, seed: 1, field: field.slice(0, 1), knockout: { first: 1, every: 1 } });
    race.phase = 'racing';
    const r = race.cars[1]!;
    Object.assign(race.player.car, { x: r.car.x, z: r.car.z - 8, vf: 40 });
    r.gone = true;
    const v = race.player.car.vf;
    for (let k = 0; k < 40; k++) race.step(SIM_DT, { ...idle, throttle: 1 });
    expect(race.player.car.vf).toBeGreaterThan(v);
  });
});

describe('story', () => {
  it('opens one step at a time and can always be completed', () => {
    const p: StoryProgress = {};
    for (const [i, e] of EPISODES.entries()) {
      const [a, b, main] = e.events;
      expect(episodeOpen(p, i)).toBe(true);
      expect(episodeOpen(p, i + 1 < EPISODES.length ? i + 1 : 0)).toBe(i + 1 >= EPISODES.length);
      expect(eventOpen(p, main)).toBe(false);
      p[a.id] = 1;
      expect(eventOpen(p, main)).toBe(false);
      p[b.id] = 2;
      expect(eventOpen(p, main)).toBe(true);
      p[main.id] = 1;
    }
    expect(storyCars(p).sort()).toEqual(CARS.map((c) => c.id).sort());
    expect(storyCars({})).toEqual(['zenra']);
    expect(new Set(STORY_EVENTS.map((e) => e.id)).size).toBe(18);
  });
  it('follows the player\'s own rival strength and gets harder', () => {
    for (const s of [0, 50, 100]) {
      const v = EPISODES.map((e) => storyStrength(e.events[0], s));
      expect(Math.min(...v)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...v)).toBeLessThanOrEqual(100);
      expect([...v].sort((a, b) => a - b)).toEqual(v);
    }
  });
  it('keeps valid progress and drops the rest', () => {
    expect(validate({ version: 1, story: { '1-1': 3, '1-2': 9, '9-9': 2, '2-1': 'x' } }).story).toEqual({ '1-1': 3 });
    expect(validate({ version: 1 }).story).toEqual({});
  });
  it('hot lap targets suit every car: a driver of that strength earns at least two stars', () => {
    for (const track of TRACKS) for (const s of [30, 45, 56, 100]) for (const car of CARS) {
      const race = run(new Race({ track, mode: 'trial', playerCar: car.id, difficulty: s, seed: 1, bot: true, laps: 2 }));
      expect(race.player.lapsDone).toBe(2);
      const e = { ...STORY_EVENTS.find((x) => x.kind === 'hotlap')!, track: track.id };
      expect(starsFor(e, s, race.player), `${track.id} ${s} ${car.id} ${race.player.bestLap.toFixed(2)} for ${hotLapTargets(track.id, s).join(' ')}`).toBeGreaterThanOrEqual(2);
    }
  });
  it('every event runs to a result', () => {
    const tally: string[] = [];
    for (const e of STORY_EVENTS) {
      const s = storyStrength(e, 50), rivals = e.kind === 'duel' ? field.filter((f) => f.name === e.rival) : field;
      const race = run(new Race({ track: trackById(e.track), mode: e.kind === 'hotlap' ? 'trial' : 'race', playerCar: 'zenra', difficulty: s, seed: 5, bot: true, laps: e.laps, damage: 'light', field: rivals, knockout: e.kind === 'knockout' ? KNOCKOUT : undefined }));
      expect(race.phase, e.id).toBe('finished');
      expect(race.cars.length).toBe({ race: 6, knockout: 6, duel: 2, hotlap: 1 }[e.kind]);
      tally.push(`${e.id} ${e.kind} p${race.player.position} ${starsFor(e, s, race.player)}* ${race.time.toFixed(0)}s`);
    }
    console.log(tally.join('\n'));
  });

  it('uses every track twice, never back to back', () => {
    for (const t of TRACKS) expect(STORY_EVENTS.filter((e) => e.track === t.id), t.id).toHaveLength(2);
    STORY_EVENTS.slice(1).forEach((e, i) => expect(e.track, e.id).not.toBe(STORY_EVENTS[i]!.track));
  });
});

describe('cutscenes', () => {
  it('has an opening and a closing scene for every episode, and one before every event', () => {
    expect(SCENES).toHaveLength(EPISODES.length * 2 + STORY_EVENTS.length);
    expect(new Set(SCENES.map((x) => x.id)).size).toBe(SCENES.length);
    EPISODES.forEach((_, i) => { expect(openingOf(i).title).toBeDefined(); expect(afterEpisode(i).shots.length).toBeGreaterThan(1); });
    for (const e of STORY_EVENTS) expect(beforeEvent(e.id).shots.length).toBeGreaterThan(1);
  });
  it('only uses known people, and leaves time to read every line', () => {
    for (const { id, shots } of SCENES) for (const [i, x] of shots.entries()) {
      for (const v of [x, ...(x.cuts ?? [])]) {
        for (const c of v.cars) expect(['You', 'Sable', ...RIVAL_NAMES], id).toContain(c);
        for (const p of v.people) expect(CAST[p], `${id} ${p}`).toBeDefined();
        // Everything but an empty road or room has a star of the right kind.
        if (v.cam !== 'place' && !x.big) expect((PEOPLE_CAMS.includes(v.cam) ? v.people : v.cars).length, `${id} ${v.cam}`).toBeGreaterThan(0);
        if (v.cam === 'two' || v.cam === 'over') expect(v.people, id).toHaveLength(2);
      }
      if (!x.line) { expect(x.big, id).toBeTruthy(); continue; }
      const [who, says] = x.line;
      expect(CAST[who], `${id} ${who}`).toBeDefined();
      expect(says.length, says).toBeLessThan(125);
      // 180 words a minute is a relaxed pace.
      expect(shotSeconds(x, clipOf(id, i))).toBeGreaterThan(says.split(' ').length / 3);
    }
  });
  it('tells one story: a host, recaps, teasers and a culprit', () => {
    const first = (who: string) => SCENES.findIndex((x) => x.shots.some((y) => y.people[0] === who && y.intro));
    for (const who of ['Juno', 'Vega', 'Onyx', 'Kestrel', 'Prism', 'Halo', 'Vane', 'Sable']) expect(first(who), who).toBeGreaterThanOrEqual(0);
    expect(CAST.Juno!.role).toContain('Host');
    for (let i = 1; i < EPISODES.length; i++) {
      expect(openingOf(i).shots[0]!.big).toBe('Previously');
      expect(afterEpisode(i - 1).shots.at(-1)!.big).toBe('Next time');
    }
    EPISODES.forEach((_, i) => expect(openingOf(i).shots.filter((x) => x.title)).toHaveLength(1));
  });
  it('has an up-to-date recording of every line, one voice per person, that fits its shot', () => {
    const clips = voiceLines as Record<string, { text: string; voice: string; seconds: number }>, voices: Record<string, Set<string>> = {};
    let count = 0;
    for (const { id, shots } of SCENES) for (const [i, x] of shots.entries()) {
      if (!x.line) continue;
      const clip = clipOf(id, i), v = clips[clip];
      count++;
      // Changed a line? Run `node tools/voices.mjs` again.
      expect(v?.text, clip).toBe(x.line[1]);
      expect(statSync(`public/assets/voice/${clip}.mp3`).size, clip).toBeGreaterThan(2000);
      // The whole line is always heard, with a beat after it.
      expect(shotSeconds(x, clip), clip).toBeGreaterThan(v!.seconds + 0.5);
      (voices[x.line[0]] ??= new Set()).add(v!.voice);
    }
    expect(Object.keys(clips)).toHaveLength(count);
    expect(Object.values(voices).every((v) => v.size === 1)).toBe(true);
    expect(new Set(Object.values(voices).map((v) => [...v][0])).size).toBe(Object.keys(CAST).filter((x) => x !== 'You').length);
  });
  it('remembers which ones have played and ignores anything else in a save', () => {
    expect(validate({ version: 1, seen: ['ep1-open', 'nope', 7, 'ep2-3', 'open-1'] }).seen).toEqual(['ep1-open', 'ep2-3']);
    expect(validate({ version: 1, seen: 'open-1' }).seen).toEqual([]);
    expect(validate({ version: 1 }).seen).toEqual([]);
  });
});
