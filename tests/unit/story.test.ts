import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import script from '../../src/data/script.json';
import voiceLines from '../../src/data/voiceLines.json';
import { CARS } from '../../src/data/cars';
import { callDue, DRIVER_CARS, EPISODES, episodeOpen, eventOpen, hotLapTargets, KNOCKOUT, missedLine, STORY_EVENTS, starsFor, storyCars, storyStrength, type StoryProgress } from '../../src/data/story';
import { afterEpisode, beforeEvent, CAST, openingOf, SCENES, timing } from '../../src/data/scenes';
import { fault, kindOfSubject, read } from '../../src/data/film/lang';
import { clean, pieces, type Recording } from '../../src/data/speech';
import { LOOKS } from '../../src/render/stage/looks';
import { trackById, TRACKS } from '../../src/data/tracks';
import { SIM_DT } from '../../src/data/tuning';
import { validate } from '../../src/save/storage';
import { idleInput } from '../../src/sim/car';
import { Race, RIVAL_NAMES } from '../../src/sim/race';
// @ts-expect-error A plain script without types.
import { parse, SOURCE } from '../../tools/script.mjs';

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
    EPISODES.forEach((_, i) => { expect(openingOf(i).shots.some((x) => x.title)).toBe(true); expect(afterEpisode(i).shots.length).toBeGreaterThan(1); });
    for (const e of STORY_EVENTS) expect(beforeEvent(e.id).shots.length).toBeGreaterThan(1);
  });
  const every = SCENES.flatMap((s) => s.shots.map((x, i) => ({ id: s.id, i, x, at: `${s.id} ${i + 1}`, t: timing(s.id, x, i) })));
  const spoken = every.flatMap(({ x, t }) => t.steps.map((s, k) => ({ clip: s.clip, ...x.lines[k]! })));

  it('says exactly what overdrive-story-transcript.txt says', () => {
    // Changed the transcript? Run `npm run script`, then tools/voices.mjs.
    expect(script).toEqual(parse(readFileSync(SOURCE, 'utf8')));
    const written = Object.values(script.scenes).flat().flatMap((x) => (x.beats as { says?: string }[]).flatMap((b) => b.says ?? []));
    expect(spoken.map((l) => l.says)).toEqual(written);
    expect(every).toHaveLength(159);
    expect(written).toHaveLength(309);
  });
  it('shows the very words that were recorded, each phrase no sooner than it is heard', () => {
    const clips = voiceLines as unknown as Record<string, Recording>;
    for (const { clip, says } of [...spoken, ...STORY_EVENTS.flatMap((e) => e.radio)]) {
      const r = clips[clip]!, ps = pieces(says, clip);
      expect(r.text, clip).toBe(says);
      // The caption is these pieces, one after another. Pause tags are silence and nothing else.
      expect(ps.map((p) => p.text).join(' ').trim(), clip).toBe(says.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      expect(clean(says), clip).not.toMatch(/[<>]/);
      expect(r.parts, clip).toHaveLength(ps.length);
      ps.forEach((p, k) => {
        const [a, b] = r.parts[k]!, next = r.parts[k + 1];
        if (p.text) expect(b, clip).toBeGreaterThan(a);
        if (next) expect(next[0] - b, `${clip} pause ${k + 1}`).toBeGreaterThanOrEqual(p.rest - 0.02);
      });
      expect(r.parts.at(-1)![1], clip).toBeLessThanOrEqual(r.seconds + 0.02);
    }
  });
  it('has directions that can be read, for people, places and moments that exist', () => {
    const names = new Set(['You', ...Object.keys(LOOKS)]);
    for (const { at, x, t } of every) for (const [k, s] of t.stages.entries()) {
      const placed = new Set<string>();
      expect(s.from, at).toBeLessThan(t.total);
      if (k) expect(s.from, at).toBeGreaterThan(t.stages[k - 1]!.from);
      for (const e of read(s.take.play)) {
        expect(fault(e), `${at}: ${e.source}`).toBe('');
        const kind = kindOfSubject(e.who), name = e.who.replace(/^[#@]/, '');
        if (kind === 'person') expect(names.has(name), `${at} ${name}`).toBe(true);
        if (kind === 'car') expect(['You', 'Sable', ...RIVAL_NAMES], at).toContain(name);
        if (['person', 'prop', 'car'].includes(kind) && e.acts.some((a) => ['at', 'on'].includes(a.verb))) placed.add(e.who);
      }
      // Nobody acts without being there.
      for (const e of s.events) if (['person', 'car'].includes(kindOfSubject(e.who))) expect(placed.has(e.who), `${at}: ${e.source}`).toBe(true);
      for (const e of s.events) expect(e.t, `${at}: ${e.source}`).toBeLessThanOrEqual(t.total + 0.01);
      expect(s.events.some((e) => e.who === 'cam'), at).toBe(true);
      void x;
    }
  });
  it('gives every shot time: lines never overlap, and takes come in order', () => {
    let all = 0;
    for (const { at, x, t } of every) {
      all += t.total;
      t.steps.reduce((end, s) => { expect(s.start, at).toBeCloseTo(end, 6); expect(s.from).toBeGreaterThanOrEqual(s.start); expect(s.end).toBeGreaterThanOrEqual(s.spoken); return s.end; }, 0);
      expect(t.total, at).toBeGreaterThanOrEqual(t.steps.at(-1)?.end ?? 1.5);
      for (const l of x.lines) expect(CAST[l.who], `${at} ${l.who}`).toBeDefined();
    }
    expect(all / 60).toBeGreaterThan(20);
    expect(all / 60).toBeLessThan(60);
  });
  it('introduces everybody, recaps and teases', () => {
    const plates = SCENES.flatMap((s) => s.shots.flatMap((x) => x.plate?.name ?? []));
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
  it('has an up-to-date recording of every line and radio call, one voice per person and three ways of speaking for Juno', () => {
    const clips = voiceLines as Record<string, { text: string; voice: string; seconds: number }>, voices: Record<string, Set<string>> = {}, wanted: { clip: string; who: string; says: string }[] = [];
    wanted.push(...spoken);
    for (const e of STORY_EVENTS) wanted.push(...e.radio);
    for (const { clip, who, says } of wanted) {
      const v = clips[clip];
      // Changed a line? Run `node tools/voices.mjs` again.
      expect(v?.text, clip).toBe(says);
      expect(existsSync(`public/assets/voice/${clip}.mp3`), clip).toBe(true);
      expect(statSync(`public/assets/voice/${clip}.mp3`).size / 5000, clip).toBeCloseTo(v!.seconds, 1);
      // Nobody gabbles, and no recording is cut short: at most 6 words a second.
      expect(v!.seconds, `${clip} ${says}`).toBeGreaterThan(clean(says).split(' ').length / 6);
      (voices[who] ??= new Set()).add(v!.voice.split(' ').slice(0, 3).join(' '));
    }
    expect(new Set(wanted.map((w) => w.clip)).size).toBe(wanted.length);
    expect(Object.keys(clips).sort()).toEqual(wanted.map((w) => w.clip).sort());
    expect(readdirSync('public/assets/voice')).toHaveLength(wanted.length);
    for (const [who, v] of Object.entries(voices)) expect(v.size, who).toBe(who === 'Juno' ? 3 : 1);
    // On air, off air, and once, right at the end of the season, somewhere in between.
    expect(Object.keys(clips).filter((c) => clips[c]!.voice.startsWith('bf_emma 0.98 0.94'))).toEqual(['ep6-end-20-1']);
    const used = Object.values(voices).flatMap((v) => [...v]);
    expect(new Set(used).size).toBe(used.length);
    // The other Juno is kept back for the end of episode 4, and is heard again in the recap after it.
    const real = clips['ep4-end-2-1']!.voice.split(' ').slice(0, 3).join(' ');
    expect(Object.keys(clips).filter((c) => clips[c]!.voice.startsWith(real)).every((c) => /^ep(4|6)-end|^ep5-open-1-2$/.test(c))).toBe(true);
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
