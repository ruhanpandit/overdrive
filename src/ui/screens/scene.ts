import { CAST, clipOf, shotSeconds, type Scene, type Shot } from '../../data/scenes';
import { DRIVER_CARS } from '../../data/story';
import { carById } from '../../data/cars';
import { h, svg } from '../dom';
import type { Screen } from '../router';

const face = (who: string) => {
  const c = CAST[who]!;
  return svg(`<svg viewBox="0 0 64 64" aria-hidden="true">${c.headset
    ? `<path d="M12 36a20 20 0 0 1 40 0" fill="none" stroke="${c.body}" stroke-width="5"/><rect x="7" y="33" width="11" height="17" fill="${c.visor}"/><rect x="46" y="33" width="11" height="17" fill="${c.visor}"/><path d="M52 49q-2 9-15 9" fill="none" stroke="${c.body}" stroke-width="4"/><rect x="28" y="54" width="10" height="7" fill="${c.body}"/>`
    : `<path d="M10 34C10 17 20 7 33 7s22 11 22 26v10l-6 13H22L10 46z" fill="${c.body}" stroke="rgb(255 255 255 / .35)" stroke-width="1.5"/><path d="M24 26h31v13l-5 4H28l-6-7z" fill="${c.visor}"/><path d="M28 29h20l-3 4H27z" fill="#fff" opacity=".45"/>`}</svg>`);
};

/** Plays one scene: a caption over whatever `film` shows. Confirm moves on, back skips the rest. */
export class Cutscene {
  readonly screen: Screen;
  private readonly bubble = h('button', { class: 'caption', type: 'button', 'data-nav': 'next', 'data-initial': true, onclick: () => this.tap() });
  private readonly plate = h('div', { class: 'plate' });
  private index = -1;
  private left = 0;
  private shown = 0;
  private over = false;

  constructor(private readonly scene: Scene, private readonly film: (shot: Shot, take: number) => void, private readonly done: () => void) {
    this.screen = {
      name: 'scene', hints: { confirm: 'Next', back: 'Skip scene' }, back: () => this.finish(),
      el: h('div', {}, h('p', { class: 'on-air' }, h('b', {}, 'Live')), !!scene.title && h('div', { class: 'title' }, h('small', {}, scene.title.over), h('h1', {}, scene.title.name)), this.plate,
        h('div', { class: 'speech' }, this.bubble), h('button', { class: 'skip', type: 'button', 'data-nav': 'skip', onclick: () => this.finish() }, 'Skip scene')),
    };
  }

  next(): void {
    const shot = this.scene.shots[++this.index];
    if (!shot) return this.finish();
    const [who, text] = shot.line, star = shot.intro ? (shot.line[0] === 'Sable' ? 'Sable' : shot.cars[0]!) : null;
    this.left = shotSeconds(shot, clipOf(this.scene.id, this.index));
    this.shown = performance.now();
    this.screen.el.classList.toggle('titled', this.index === 0 && !!this.scene.title);
    this.bubble.replaceChildren(face(who), h('span', { 'aria-live': 'polite' }, h('b', {}, who), h('span', {}, text)));
    this.plate.hidden = !star;
    if (star) this.plate.replaceChildren(h('b', {}, star), h('span', {}, CAST[star]!.role), DRIVER_CARS[star] ? h('small', {}, carById(DRIVER_CARS[star]!).name) : '');
    this.film(shot, this.index);
  }

  /** Films the current shot again, after the graphics came back. */
  refilm(): void {
    const shot = this.scene.shots[this.index];
    if (shot) this.film(shot, this.index);
  }

  tick(dt: number): void {
    this.left -= dt;
    if (this.left <= 0) this.next();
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
