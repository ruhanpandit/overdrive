import { carById } from '../../data/cars';
import { CAST, onAir, timing, type Line, type Scene, type Shot, type Timing, type View } from '../../data/scenes';
import { DRIVER_CARS } from '../../data/story';
import { h } from '../dom';
import type { Screen } from '../router';

/** What the player hands on to the picture and the sound. */
export interface Crew {
  /** A new view. `cut` counts from 0 within the shot. `back` stands at the back of the set. */
  film(view: View, take: { n: number; roll?: [number, number]; back?: string }, shot: Shot, cut: number): void;
  /** Somebody starts a line, or everybody is silent. */
  say(line: Line | null, clip: string): void;
  cue(what: string): void;
}
/** Tricks of the picture, which have to happen even if the moment is skipped. */
const PICTURE = ['lost', 'dark', 'bright'];

/** Plays one scene. Confirm moves on to the next line, back skips the rest. */
export class Cutscene {
  readonly screen: Screen;
  private readonly bubble = h('button', { class: 'caption', type: 'button', 'data-nav': 'next', 'data-initial': true, onclick: () => this.tap() });
  private readonly plate = h('div', { class: 'plate' });
  private readonly big = h('div', { class: 'shout', 'aria-hidden': true });
  private readonly badge = h('p', { class: 'on-air' }, h('b', {}, 'Live'));
  private readonly clock = h('div', { class: 'minute num', 'aria-hidden': true });
  private time: Timing = { steps: [], cuts: [0], cues: [], total: 0 };
  private index = -1;
  private t = 0;
  private cut = 0;
  private cued = 0;
  /** Which step this is, twice over, plus one once its line has begun. */
  private said = -1;
  private shown = 0;
  private over = false;

  constructor(private readonly scene: Scene, private readonly crew: Crew, private readonly done: () => void) {
    this.screen = {
      name: 'scene', hints: { confirm: 'Next', back: 'Skip scene' }, back: () => this.finish(),
      el: h('div', {}, h('div', { class: 'veil', 'aria-hidden': true }), this.badge, !!scene.title && h('div', { class: 'title' }, h('small', {}, scene.title.over), h('h1', {}, scene.title.name)), this.big, this.plate, this.clock,
        h('div', { class: 'speech' }, this.bubble), h('button', { class: 'skip', type: 'button', 'data-nav': 'skip', onclick: () => this.finish() }, 'Skip scene')),
    };
  }

  private get shot(): Shot { return this.scene.shots[this.index]!; }

  start(): void { this.nextShot(); }

  private nextShot(): void {
    if (++this.index >= this.scene.shots.length) return this.finish();
    const { shot } = this, { el } = this.screen;
    this.time = timing(this.scene.id, shot, this.index);
    this.t = this.cut = this.cued = 0;
    this.said = -1;
    el.classList.remove('lost', 'dark');
    el.classList.toggle('recap', !!shot.recap);
    el.classList.toggle('titled', !!shot.title);
    el.classList.toggle('tipped', !!shot.cues?.some((c) => c[2] === 'tip'));
    this.caption(null);
    this.big.replaceChildren();
    this.plate.hidden = !shot.plate;
    if (shot.plate) { const [name, role] = shot.plate, car = DRIVER_CARS[name!]; this.plate.replaceChildren(h('b', {}, name!), role ? h('span', {}, role) : '', car && name !== 'Sable' ? h('small', {}, carById(car).name) : ''); }
    this.clock.hidden = !shot.clock;
    this.film();
    this.run();
  }

  /** Films the current view again, also after the graphics came back. */
  refilm(): void { if (this.shot) this.film(); }

  private film(): void {
    const { shot } = this, v = shot.views[this.cut]!;
    this.badge.hidden = !onAir(shot, v);
    this.crew.film(v, { n: this.index + this.cut * 0.37, roll: shot.roll, back: this.backOf(v) }, shot, this.cut);
  }

  /** Two people talking keep their places all scene long, whoever is on camera. */
  private backOf(v: View): string | undefined {
    if (v.cam !== 'over') return undefined;
    const pair = v.people.slice(0, 2).map((p) => p.name).sort().join(), same = this.scene.shots.flatMap((s) => s.views).filter((x) => x.cam === 'over' && x.at === v.at && x.people.slice(0, 2).map((p) => p.name).sort().join() === pair);
    return (same.find((x) => x.props.length) ?? same[0])?.people[0]!.name;
  }

  private caption(line: Line | null): void {
    // Always say what somebody does, so a voice over other pictures is never a mystery.
    if (line) this.bubble.replaceChildren(h('span', { 'aria-live': 'polite' }, h('b', {}, line.who, h('small', {}, /radio/.test(line.how ?? '') ? 'Over the radio' : CAST[line.who]!.role)), h('span', {}, line.says)));
    else this.bubble.replaceChildren(h('span', { 'aria-hidden': true }, h('span', {}, '')));
    this.bubble.classList.toggle('long', (line?.says.length ?? 0) > 150);
    this.bubble.setAttribute('aria-label', line ? `${line.who}: ${line.says}` : 'Next');
  }

  tick(dt: number): void {
    this.t += dt;
    if (this.t >= this.time.total) this.nextShot(); else this.run();
  }

  /** Does everything that is due by now. */
  private run(skipping = false): void {
    const { t, time: { steps, cuts, cues, total }, shot } = this, { el } = this.screen;
    for (let c = this.cut + 1; c < cuts.length && t >= cuts[c]!; c++) { this.cut = c; this.film(); }
    for (; this.cued < cues.length && t >= cues[this.cued]!.t; this.cued++) {
      const { what } = cues[this.cued]!;
      if (PICTURE.includes(what)) { el.classList.toggle('dark', what === 'dark'); if (what === 'lost') el.classList.add('lost'); if (what === 'lost') this.badge.hidden = true; }
      else if (!skipping) this.crew.cue(what);
    }
    // Two phases to each step: the silence, then the line.
    const i = steps.findLastIndex((s) => t >= s.start), now = steps[i], phase = now ? i * 2 + (now.line && t >= now.from ? 1 : 0) : -1;
    if (now && phase !== this.said) {
      this.said = phase;
      const speaks = phase % 2 === 1;
      if (speaks) { this.shown = performance.now(); this.caption(now.line!); }
      // A long silence takes the last caption away. A short one leaves it up.
      else if (!now.line || now.from - now.start > 1.2) this.caption(null);
      this.crew.say(speaks ? now.line! : null, speaks ? now.clip! : '');
    }
    if (shot.big && !this.big.childElementCount && t >= (shot.bigAt ?? 0)) this.big.replaceChildren(h('b', {}, shot.big));
    if (shot.cues?.some((c) => c[2] === 'bright')) this.plate.hidden = this.cued < cues.length;
    if (shot.clock) { const [a, b] = shot.clock; this.clock.textContent = String(Math.max(0, Math.ceil(a + (b - a) * Math.min(1, t / total)))); }
  }

  /** On to the next line: through the silence before one that has not been heard yet, or past the one being spoken. */
  next(): void {
    const { steps } = this.time, i = steps.findIndex((s) => this.t < s.end), now = steps[i];
    if (!now) return this.nextShot();
    const to = this.t < now.from && now.line ? now.from : steps[i + 1]?.start;
    if (to === undefined) return this.nextShot();
    this.t = to;
    this.crew.say(null, '');
    this.run(true);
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
