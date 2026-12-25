import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import script from '../../src/data/script.json';
import voiceLines from '../../src/data/voiceLines.json';
import { CARS } from '../../src/data/cars';
import { callDue, DRIVER_CARS, EPISODES, episodeOpen, eventOpen, hotLapTargets, KNOCKOUT, missedLine, STORY_EVENTS, starsFor, storyCars, storyStrength, type StoryProgress } from '../../src/data/story';
import { afterEpisode, beforeEvent, CAST, openingOf, SCENES, timing } from '../../src/data/scenes';
import { trackById, TRACKS } from '../../src/data/tracks';
import { SIM_DT } from '../../src/data/tuning';
import { validate } from '../../src/save/storage';
import { idleInput } from '../../src/sim/car';
import { Race, RIVAL_NAMES } from '../../src/sim/race';
// @ts-expect-error A plain script without types.
import { parse } from '../../tools/script.mjs';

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
  it('says exactly what transcript.txt says', () => {
    // Changed the transcript? Run `npm run script`, then tools/voices.mjs.
    expect(script).toEqual(parse(readFileSync('transcript.txt', 'utf8')));
    const lines = SCENES.flatMap((s) => s.shots.flatMap((x, i) => timing(s.id, x, i).steps.flatMap((t) => t.line?.says ?? [])));
    const written = Object.values(script.scenes).flat().flatMap((x) => (x.beats as { says?: string }[]).flatMap((b) => b.says ?? []));
    expect(lines).toEqual(written);
    // Nothing on the page was passed over: every quoted name in capitals followed by a colon is somebody's line.
    const cues = readFileSync('transcript.txt', 'utf8').replace(/\r/g, '').split('\n').filter((l) => /^ {8}[A-Z][A-Z ]*(\([^)]*\))?:$/.test(l)).length;
    expect(cues).toBeGreaterThanOrEqual(written.length);
    expect(written.length).toBeGreaterThan(300);
  });
  it('only films known people from cameras that suit them', () => {
    const roads = ['grid', 'front', 'side', 'chase', 'post'], people = ['talk', 'low', 'two', 'over', 'walk', 'crew', 'desk'];
    for (const { id, shots } of SCENES) for (const [i, x] of shots.entries()) for (const v of x.views) {
      const at = `${id} ${i + 1} ${v.cam}`;
      for (const p of v.people) expect(CAST[p.name] ?? /^(You|Kestrel|Halo|Prism|Sable|Rigger|Grace|Morris|Guard|Crew)/.test(p.name), `${at} ${p.name}`).toBeTruthy();
      for (const c of v.cars) expect(['You', 'Sable', ...RIVAL_NAMES], at).toContain(c.name);
      if (people.includes(v.cam)) expect(v.people.length, at).toBeGreaterThan(0);
      if (roads.includes(v.cam)) expect(v.cars.length, at).toBeGreaterThan(0);
      if (v.cam === 'two' || v.cam === 'over') expect(v.people.length, at).toBeGreaterThanOrEqual(2);
    }
  });
  it('gives every shot time: lines never overlap, cuts and sounds come in order and inside the shot', () => {
    let all = 0;
    for (const { id, shots } of SCENES) for (const [i, x] of shots.entries()) {
      const t = timing(id, x, i), at = `${id} ${i + 1}`;
      all += t.total;
      t.steps.reduce((end, s) => { expect(s.start, at).toBeCloseTo(end, 6); expect(s.from).toBeGreaterThanOrEqual(s.start); expect(s.end).toBeGreaterThanOrEqual(s.from); return s.end; }, 0);
      // A shot in which nobody speaks still has to last long enough to be seen.
      expect(t.total, at).toBeGreaterThanOrEqual(t.steps.at(-1)?.end ?? 1.5);
      expect(t.cuts, at).toHaveLength(x.views.length);
      t.cuts.forEach((c, k) => expect(c, at).toBeGreaterThanOrEqual(k ? t.cuts[k - 1]! + 0.4 : 0));
      expect(t.cuts.at(-1), at).toBeLessThan(t.total);
      for (const c of t.cues) expect(c.t, `${at} ${c.what}`).toBeLessThanOrEqual(t.total);
      for (const s of t.steps) if (s.line) expect(CAST[s.line.who], `${at} ${s.line.who}`).toBeDefined();
    }
    expect(all / 60).toBeGreaterThan(20);
    expect(all / 60).toBeLessThan(45);
  });
  it('introduces everybody, recaps and teases', () => {
    const plates = SCENES.flatMap((s) => s.shots.flatMap((x) => x.plate?.[0] ?? []));
    for (const who of ['Juno', 'Vega', 'Onyx', 'Kestrel', 'Prism', 'Halo', 'Vane', 'Sable']) expect(plates, who).toContain(who);
    expect(CAST.Juno!.role).toContain('Host');
    EPISODES.forEach((_, i) => {
      expect(openingOf(i).shots.filter((x) => x.title)).toHaveLength(1);
      if (!i) return;
      expect(openingOf(i).shots[0]!.big).toBe('PREVIOUSLY');
      expect(openingOf(i).shots[0]!.recap).toBe(true);
      expect(afterEpisode(i - 1).shots.at(-1)!.big).toBe('NEXT TIME');
    });
  });
  it('has an up-to-date recording of every line and radio call, one voice per person and two for Juno', () => {
    const clips = voiceLines as Record<string, { text: string; voice: string; seconds: number }>, voices: Record<string, Set<string>> = {}, wanted: { clip: string; who: string; says: string }[] = [];
    for (const { id, shots } of SCENES) shots.forEach((x, i) => { for (const s of timing(id, x, i).steps) if (s.line) wanted.push({ clip: s.clip!, ...s.line }); });
    for (const e of STORY_EVENTS) wanted.push(...e.radio);
    for (const { clip, who, says } of wanted) {
      const v = clips[clip];
      // Changed a line? Run `node tools/voices.mjs` again.
      expect(v?.text, clip).toBe(says);
      expect(existsSync(`public/assets/voice/${clip}.mp3`), clip).toBe(true);
      expect(statSync(`public/assets/voice/${clip}.mp3`).size / 5000, clip).toBeCloseTo(v!.seconds, 1);
      // Nobody gabbles, and no recording is cut short: at most 6 words a second.
      expect(v!.seconds, `${clip} ${says}`).toBeGreaterThan(says.split(' ').length / 6);
      (voices[who] ??= new Set()).add(v!.voice.split(' ').slice(0, 3).join(' '));
    }
    expect(new Set(wanted.map((w) => w.clip)).size).toBe(wanted.length);
    expect(Object.keys(clips).sort()).toEqual(wanted.map((w) => w.clip).sort());
    expect(readdirSync('public/assets/voice')).toHaveLength(wanted.length);
    for (const [who, v] of Object.entries(voices)) expect(v.size, who).toBe(who === 'Juno' ? 2 : 1);
    const every = Object.values(voices).flatMap((v) => [...v]);
    expect(new Set(every).size).toBe(every.length);
    // The other Juno is kept back for the end of episode 4.
    const real = clips['ep4-end-2-1']!.voice.split(' ').slice(0, 3).join(' ');
    expect(Object.keys(clips).filter((c) => clips[c]!.voice.startsWith(real)).every((c) => /^ep(4|6)-end/.test(c))).toBe(true);
  });
  it('remembers which ones have played and ignores anything else in a save', () => {
    expect(validate({ version: 1, seen: ['ep1-open', 'nope', 7, 'ep2-3', 'open-1'] }).seen).toEqual(['ep1-open', 'ep2-3']);
    expect(validate({ version: 1, seen: 'open-1' }).seen).toEqual([]);
    expect(validate({ version: 1 }).seen).toEqual([]);
  });
});

describe('race radio, results and odds', () => {
  const calls = STORY_EVENTS.flatMap((e) => e.radio.map((c) => ({ e, c })));
  it('has a moment for every call, and words for every result', () => {
    for (const { e, c } of calls) {
      expect(c.when, c.clip).toBeDefined();
      if (c.when.lap) expect(c.when.lap, c.clip).toBeLessThanOrEqual(e.laps ?? 9);
      if (c.when.passed) expect(e.rival ?? c.when.passed).toBe(c.when.passed);
    }
    for (const e of STORY_EVENTS) { expect(e.brief.length, e.id).toBeGreaterThan(0); expect(e.won.length, e.id).toBeGreaterThan(0); expect(e.odds, e.id).not.toBe(''); }
  });
  it('makes calls when they are due and not before', () => {
    const now = { time: 20, lap: 0.5, nextCut: 35, ahead: () => false, quiet: 0 }, say = (when: object) => ({ who: 'Vega', says: '', clip: '', when });
    expect(callDue(say({ lap: 1, at: 0.65 }), now)).toBe(false);
    expect(callDue(say({ lap: 1, at: 0.65 }), { ...now, lap: 0.66 })).toBe(true);
    expect(callDue(say({ lap: 2, at: 0.1 }), { ...now, lap: 1.05 })).toBe(false);
    expect(callDue(say({ secs: 21 }), now)).toBe(false);
    expect(callDue(say({ secs: 19 }), now)).toBe(true);
    expect(callDue(say({ cut: 10 }), now)).toBe(false);
    expect(callDue(say({ cut: 10 }), { ...now, time: 26 })).toBe(true);
    expect(callDue(say({ passed: 'Kestrel' }), now)).toBe(false);
    expect(callDue(say({ passed: 'Kestrel' }), { ...now, ahead: (n) => n === 'Kestrel' })).toBe(true);
    expect(callDue(say({ next: true }), now)).toBe(false);
    expect(callDue(say({ next: true }), { ...now, quiet: 1 })).toBe(true);
  });
  it('after a miss: the rival who beat you, never the same line twice running, and no Sable before episode 4', () => {
    for (const e of STORY_EVENTS) for (let r = 0; r < 1; r += 0.05) {
      const l = missedLine(e, r);
      expect(l.says, e.id).toBeTruthy();
      if (e.kind === 'duel') expect(l.who, e.id).toBe(e.rival);
      else expect(missedLine(e, r, l.says).says, e.id).not.toBe(l.says);
      if (+e.id[0]! < 4) expect(l.who, e.id).not.toBe('Sable');
    }
  });
});
