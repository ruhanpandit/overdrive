import { CAST, clipOf, shotSeconds, type Scene, type Shot, type View } from '../../data/scenes';
import { DRIVER_CARS } from '../../data/story';
import { carById } from '../../data/cars';
import { h } from '../dom';
import type { Screen } from '../router';

/** Plays one scene: a caption over whatever `film` shows. Confirm moves on, back skips the rest. */
export class Cutscene {
  readonly screen: Screen;
  private readonly bubble = h('button', { class: 'caption', type: 'button', 'data-nav': 'next', 'data-initial': true, onclick: () => this.tap() });
  private readonly plate = h('div', { class: 'plate' });
  private readonly big = h('div', { class: 'shout', 'aria-hidden': true });
  private views: View[] = [];
  private cut = 0;
  private total = 1;
  private index = -1;
  private left = 0;
  private shown = 0;
  private over = false;

  constructor(private readonly scene: Scene, private readonly film: (view: View, take: number, shot: Shot, cut: number) => void, private readonly done: () => void) {
    this.screen = {
      name: 'scene', hints: { confirm: 'Next', back: 'Skip scene' }, back: () => this.finish(),
      el: h('div', {}, h('p', { class: 'on-air' }, h('b', {}, 'Live')), !!scene.title && h('div', { class: 'title' }, h('small', {}, scene.title.over), h('h1', {}, scene.title.name)), this.big, this.plate,
        h('div', { class: 'speech' }, this.bubble), h('button', { class: 'skip', type: 'button', 'data-nav': 'skip', onclick: () => this.finish() }, 'Skip scene')),
    };
  }

  next(): void {
    const shot = this.scene.shots[++this.index];
    if (!shot) return this.finish();
    const who = shot.line?.[0], star = shot.intro ? (shot.people[0] ?? shot.cars[0]!) : null;
    this.left = this.total = shotSeconds(shot, clipOf(this.scene.id, this.index));
    this.shown = performance.now();
    this.views = [shot, ...(shot.cuts ?? [])];
    this.cut = 0;
    this.screen.el.classList.toggle('titled', !!shot.title);
    // Always say what somebody does, so a voice over other pictures is never a mystery.
    if (shot.line && who) this.bubble.replaceChildren(h('span', { 'aria-live': 'polite' }, h('b', {}, who, h('small', {}, CAST[who]!.role)), h('span', {}, shot.line[1])));
    else this.bubble.replaceChildren(h('span', { 'aria-hidden': true }, h('span', {}, '')));
    this.bubble.setAttribute('aria-label', shot.line ? `${who}: ${shot.line[1]}` : 'Next');
    // A fresh element starts the slam again.
    this.big.replaceChildren(...(shot.big ? [h('b', {}, shot.big)] : []));
    this.plate.hidden = !star;
    if (star) this.plate.replaceChildren(h('b', {}, star), h('span', {}, CAST[star]!.role), DRIVER_CARS[star] ? h('small', {}, carById(DRIVER_CARS[star]!).name) : '');
    this.film(shot, this.index, shot, 0);
  }

  /** Films the current shot again, after the graphics came back. */
  refilm(): void {
    const shot = this.scene.shots[this.index];
    if (shot) this.film(this.views[this.cut]!, this.index + this.cut * 0.37, shot, this.cut);
  }

  tick(dt: number): void {
    this.left -= dt;
    if (this.left <= 0) return this.next();
    const cut = Math.min(this.views.length - 1, Math.floor((1 - this.left / this.total) * this.views.length));
    if (cut > this.cut) {
      this.cut = cut;
      this.refilm();
    }
  }

  /** The press that opened the scene, or a double tap, must not eat a line. */
  private tap(): void {
    if (performance.now() - this.shown > 250) this.next();
  }

  private finish(): void {
    if (this.over) return;
    this.over = true;
    this.done();
  }
}
