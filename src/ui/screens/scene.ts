import { carById } from '../../data/cars';
import type { Stage, Timing } from '../../data/film/lang';
import { CAST, onAir, standing, timing, unseen, type Line, type Scene, type Shot } from '../../data/scenes';
import { pieces } from '../../data/speech';
import { DRIVER_CARS } from '../../data/story';
import { h } from '../dom';
import type { Screen } from '../router';

/** What the player hands on to the picture and the sound. */
export interface Crew {
  /** A new take, joined `t` seconds into its shot. */
  film(take: Stage, t: number, opens: { title: boolean; plate: boolean }): void;
  /** Somebody starts a line, or nobody. */
  say(clip: string): void;
}
/** How long a line stays up once it has been said, and the longest silence it stays up through. */
const LINGERS = 1.1, BRIDGES = 1.6;

/** Plays one scene. Confirm moves on to the next line, back skips the rest. */
export class Cutscene {
  readonly screen: Screen;
  private readonly words = h('span', {});
  private readonly bubble = h('button', { class: 'caption', type: 'button', 'data-nav': 'next', 'data-initial': true, onclick: () => this.tap() }, this.words);
  private readonly plate = h('div', { class: 'plate' });
  private readonly title = h('div', { class: 'title' });
  private readonly big = h('div', { class: 'shout', 'aria-hidden': true });
  private readonly logo = h('div', { class: 'logo-wipe', 'aria-hidden': true, hidden: true }, h('b', {}, 'Overdrive Live'));
  private readonly badge = h('p', { class: 'on-air' }, h('b', {}, 'Live'));
  private readonly clock = h('div', { class: 'minute num', 'aria-hidden': true });
  private time: Timing = { steps: [], stages: [], clock: [], total: 0 };
  private index = -1;
  private t = 0;
  private take = -1;
  private shown = 0;
  private spoken = -1;
  private caption = '';
  /** What is written over the picture, unless the directions say otherwise. */
  private readonly texts: Record<string, boolean> = {};
  private writing: { t: number; what: string; on: boolean }[] = [];
  private over = false;

  constructor(private readonly scene: Scene, private readonly crew: Crew, private readonly done: () => void) {
    this.screen = {
      name: 'scene', hints: { confirm: 'Next', back: 'Skip scene' }, back: () => this.finish(),
      el: h('div', {}, this.badge, this.title, this.big, this.plate, this.clock, this.logo,
        h('div', { class: 'speech' }, this.bubble), h('button', { class: 'skip', type: 'button', 'data-nav': 'skip', onclick: () => this.finish() }, 'Skip scene')),
    };
  }

  private get shot(): Shot { return this.scene.shots[this.index]!; }
  /** Seconds into the shot. */
  get now(): number { return this.t; }
  get id(): string { return this.scene.id; }
  /** To a moment of any shot, counted from 0. */
  jump(shot: number, t: number): void { this.index = shot - 1; this.nextShot(); this.t = Math.min(t, this.time.total - 0.01); this.take = -1; this.run(); }

  start(): void { this.nextShot(); }

  private nextShot(): void {
    if (++this.index >= this.scene.shots.length) return this.finish();
    const { shot } = this, acts = shot.plan.takes.map((x) => x.play).join('\n'), directed = (what: string) => new RegExp(`\\btext\\b.*\\b${what}=1`).test(acts);
    this.time = timing(this.scene.id, shot, this.index);
    this.writing = this.time.stages.flatMap((s) => s.events).filter((e) => e.who === 'text').flatMap((e) => e.acts.map((a) => ({ t: e.t, what: a.verb, on: a.arg !== '0' }))).sort((a, b) => a.t - b.t);
    this.t = 0;
    this.take = this.spoken = -1;
    // Words that the directions bring in later start hidden. Everything else is there from the first frame.
    for (const what of ['big', 'title', 'plate', 'clock', 'caption']) this.texts[what] = !directed(what);
    this.texts.live = true; this.texts.logo = this.texts.tip = false;
    this.big.replaceChildren(shot.big ? h('b', {}, shot.big) : '');
    this.title.replaceChildren(...(shot.title ? [h('small', {}, shot.title.over), h('h1', {}, shot.title.name)] : []));
    if (shot.plate) { const { name, role } = shot.plate, car = DRIVER_CARS[name]; this.plate.replaceChildren(h('b', {}, name), role ? h('span', {}, role) : '', car ? h('small', {}, carById(car).name) : ''); }
    this.crew.say('');
    this.run();
  }

  /** Films the current take again, also after the graphics came back. */
  refilm(): void { const s = this.time.stages[this.take]; if (s) this.crew.film(s, this.t, { title: false, plate: false }); }

  /** Who is speaking this very moment. Mouths close in the pauses. */
  get voice(): { who: string; loud: number } {
    const { steps } = this.time, i = steps.findLastIndex((s) => this.t >= s.from), s = steps[i], line = this.shot?.lines[i];
    if (!s || !line || unseen(line)) return { who: '', loud: 0 };
    return { who: line.who, loud: s.parts.some(([a, b]) => this.t - s.from >= a && this.t - s.from < b - 0.05) ? 1 : 0 };
  }
  /** The number on the clock, if this shot has one. */
  get minute(): number | null {
    const { clock } = this.time, i = clock.findLastIndex(([t]) => this.t >= t);
    if (i < 0) return null;
    const [t0, a] = clock[i]!, next = clock[i + 1];
    return Math.max(0, Math.ceil(next ? a + (next[1] - a) * Math.min(1, (this.t - t0) / Math.max(0.01, next[0] - t0)) : a));
  }

  tick(dt: number): void {
    this.t += dt;
    if (this.t >= this.time.total) this.nextShot(); else this.run();
  }

  /** Brings the picture, the voice and the writing up to this moment. */
  private run(): void {
    const { t, shot, texts, time: { steps, stages } } = this;
    // Worked out from the start every time, so that a skip past a direction does not lose it.
    for (const w of this.writing) if (w.t <= t) texts[w.what] = w.on;
    const take = stages.findLastIndex((s) => t >= s.from);
    if (take !== this.take) {
      const first = this.take < 0;
      this.take = take;
      this.crew.film(stages[take]!, t, { title: first && !!(shot.title || shot.big), plate: first && !!shot.plate });
    }
    const i = steps.findLastIndex((s) => t >= s.from), s = steps[i];
    if (i !== this.spoken) { this.spoken = i; this.shown = performance.now(); if (s) this.crew.say(s.clip); }
    const next = steps[i + 1], up = s && texts.caption && (t < s.spoken + LINGERS || !!next && next.from - s.spoken < BRIDGES);
    this.write(up ? shot.lines[i]! : null, s ? t - s.from : 0, s?.clip ?? '', s?.parts ?? []);
    this.badge.hidden = !texts.live || !onAir(shot, shot.plan.takes[take]!);
    this.big.hidden = !shot.big || !texts.big;
    this.title.hidden = !shot.title || !texts.title;
    this.plate.hidden = !shot.plate || !texts.plate;
    this.logo.hidden = !texts.logo;
    this.title.classList.toggle('tipped', !!texts.tip);
    const n = this.minute;
    this.clock.hidden = n === null || !texts.clock;
    if (n !== null) this.clock.textContent = String(n);
  }

  /** Words come up as they are spoken: nothing after a pause can be read before it is heard. */
  private write(line: Line | null, into: number, clip: string, parts: [number, number][]): void {
    const heard = parts.filter(([a]) => into >= a - 0.02).length, key = line ? `${clip} ${heard}` : '';
    if (key === this.caption) return;
    this.caption = key;
    // Always say what somebody does, so a voice over other pictures is never a mystery.
    if (line) {
      const ps = pieces(line.says, clip);
      this.words.replaceChildren(h('b', {}, line.who, h('small', {}, standing(line) || CAST[line.who]!.role)), h('span', {}, ...ps.map((p, k) => h('span', { class: k < heard ? '' : 'later', 'aria-hidden': k >= heard }, p.text + (k < ps.length - 1 ? ' ' : '')))));
      this.bubble.classList.toggle('long', line.says.length > 170);
    } else this.words.replaceChildren('');
    this.words.toggleAttribute('aria-live', !!line);
    this.bubble.setAttribute('aria-label', line ? `${line.who}: ${pieces(line.says).slice(0, heard).map((p) => p.text).join(' ')}` : 'Next');
  }

  /** On to the next line, or the next shot after the last one. */
  next(): void {
    const to = this.time.steps.find((s) => s.from > this.t + 0.05)?.from;
    this.crew.say('');
    if (to === undefined) return this.nextShot();
    this.t = to;
    this.run();
  }

  /** The press that opened the scene, or a double tap, must not eat a line. */
  private tap(): void {
    if (performance.now() - this.shown > 250) { this.shown = performance.now(); this.next(); }
  }

  private finish(): void {
    if (this.over) return;
    this.over = true;
    this.done();
  }
}
