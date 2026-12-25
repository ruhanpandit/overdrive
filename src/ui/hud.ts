import type { Settings } from '../save/storage';
import type { Damage } from '../sim/damage';
import type { Race } from '../sim/race';
import { formatTime, h, ordinal, svg } from './dom';
import { mapShape } from './trackMap';

/** Text node that only touches the DOM when its value changes. */
class Label {
  private last = '';
  constructor(readonly el: HTMLElement) {}
  set(v: string): void {
    if (v !== this.last) { this.el.textContent = v; this.last = v; }
  }
}

export class Hud {
  private readonly pos = new Label(h('b'));
  private readonly posOf = new Label(h('span'));
  private readonly lap = new Label(h('b'));
  private readonly lapOf = new Label(h('span'));
  private readonly cur = new Label(h('b', { class: 'num' }));
  private readonly best = new Label(h('b', { class: 'num' }));
  private readonly speed = new Label(h('b', { class: 'num' }));
  private readonly unit = new Label(h('span'));
  /** Extra top-right figure: a lap time to beat, or the seconds to the next cut. */
  private readonly aim = new Label(h('b', { class: 'num' }));
  private readonly aimName = h('small');
  private readonly aimBox = h('div', { class: 'aim', hidden: true }, this.aimName, this.aim.el);
  private readonly boost = h('i');
  private readonly boostBox = h('div', { class: 'boost' }, this.boost);
  private readonly count = h('div', { class: 'count', 'aria-live': 'assertive' });
  private readonly message = h('div', { class: 'message', 'aria-live': 'polite' });
  private readonly wrong = h('div', { class: 'wrong', hidden: true }, 'Wrong way');
  private readonly posBox = h('div', { class: 'hud-pos' }, h('small', {}, 'Position'), h('div', {}, this.pos.el, this.posOf.el));
  private readonly map = h('div', { class: 'hud-map' });
  private readonly wreck = svg(`<svg viewBox="0 0 44 84" role="img" aria-label="Car damage"><path data-z="front" d="M10 22 13 8Q22 3 31 8L34 22Z"/><path data-z="left" d="M5 26H12V58H5Z"/>
    <path class="cabin" d="M15 26H29V58H15Z"/><path data-z="right" d="M32 26H39V58H32Z"/><path data-z="rear" d="M10 62H34L32 77H12Z"/></svg>`);
  private readonly wreckBox = h('div', { class: 'hud-damage' }, this.wreck);
  private readonly zones = [...this.wreck.querySelectorAll<SVGPathElement>('[data-z]')].map((el) => ({ el, key: el.dataset.z as keyof Damage, shown: -1 }));
  private dots: SVGCircleElement[] = [];
  private project: (x: number, z: number) => [number, number] = () => [0, 0];
  private messageLeft = 0;
  private lastBoost = -1;

  constructor(readonly root: HTMLElement) {
    root.append(
      h('div', { class: 'hud-tl' }, this.posBox, h('div', { class: 'hud-lap' }, h('small', {}, 'Lap'), h('div', {}, this.lap.el, this.lapOf.el))),
      h('div', { class: 'hud-tr' }, this.aimBox, h('div', {}, h('small', {}, 'Lap time'), this.cur.el), h('div', {}, h('small', {}, 'Best'), this.best.el)),
      this.map, this.wreckBox,
      h('div', { class: 'hud-br' }, h('div', { class: 'speed' }, this.speed.el, this.unit.el), this.boostBox, h('small', {}, 'Boost')),
      this.count, this.message, this.wrong,
    );
  }

  begin(race: Race, target = 0): void {
    const knockout = race.nextCut < Infinity;
    this.aimBox.hidden = !knockout && !target;
    this.aimBox.classList.remove('danger');
    this.aimName.textContent = knockout ? 'Next cut' : 'Three stars';
    this.aim.set(knockout ? '' : formatTime(target));
    const m = mapShape(race.track);
    this.project = m.project;
    const el = svg(`<svg viewBox="${m.viewBox}" aria-hidden="true"><path class="edge" d="${m.path}"/><path class="line" d="${m.path}"/>
      <path class="start" d="M-26 0H26" transform="translate(${m.start.x} ${m.start.y}) rotate(${m.start.angle + 90})"/>${race.cars.map((c) => `<circle r="${c.isPlayer ? 19 : 13}" class="${c.isPlayer ? 'me' : 'rival'}"/>`).reverse().join('')}</svg>`);
    this.dots = [...el.querySelectorAll('circle')].reverse();
    this.map.replaceChildren(el);
    this.showDamage(race);
    this.posBox.hidden = race.mode === 'trial';
    this.count.textContent = this.message.textContent = '';
    this.setCount('');
    this.message.className = 'message';
    this.wrong.hidden = true;
    this.root.hidden = false;
  }

  private countLeft = 0;

  showDamage(race: Race): void {
    this.wreckBox.hidden = race.damage === 'off';
  }

  say(text: string, kind: 'info' | 'good' = 'info', seconds = 2.4): void {
    this.message.textContent = text;
    this.message.className = `message show ${kind}`;
    this.messageLeft = seconds;
  }

  setCount(text: string): void {
    this.countLeft = text ? 0.95 : 0;
    this.count.textContent = text;
    this.count.className = 'count';
    void this.count.offsetWidth;
    if (text) this.count.className = `count show${text === 'GO' ? ' go' : ''}`;
  }

  update(race: Race, best: number, units: Settings['units'], dt: number): void {
    if (this.countLeft > 0 && (this.countLeft -= dt) <= 0) this.setCount('');
    const p = race.player;
    this.pos.set(ordinal(p.position));
    this.posOf.set(`/ ${Math.max(race.running, p.position)}`);
    if (race.nextCut < Infinity) {
      this.aim.set(race.phase === 'finished' ? '-' : (race.nextCut - race.time).toFixed(1));
      this.aimBox.classList.toggle('danger', race.phase === 'racing' && p.position === race.running);
    }
    this.lap.set(String(Math.min(p.lapsDone + 1, race.laps)));
    this.lapOf.set(race.laps < Infinity ? `/ ${race.laps}` : '');
    this.cur.set(p.nextCheckpoint > 0 && race.phase === 'racing' ? formatTime(Math.max(0.001, race.time - p.lapStart)) : race.phase === 'finished' ? formatTime(p.lastLap) : '0:00.000');
    this.best.set(formatTime(best));
    const v = Math.hypot(p.car.vf, p.car.vr) * (units === 'mph' ? 2.23694 : 3.6);
    this.speed.set(String(Math.round(v)));
    this.unit.set(units === 'mph' ? 'mph' : 'km/h');
    const b = Math.round(p.car.boost * 200) / 200;
    if (b !== this.lastBoost) { this.boost.style.transform = `scaleX(${b})`; this.lastBoost = b; }
    this.boostBox.classList.toggle('on', p.car.boosting);
    this.wrong.hidden = p.wrongWay < 1.5 || race.phase !== 'racing';
    for (const q of this.zones) {
      // Ten steps from dim through amber to red.
      const v = Math.round(p.damage[q.key] * 10);
      if (v === q.shown) continue;
      q.shown = v;
      q.el.style.fill = v === 0 ? '' : `hsl(${46 - v * 4.6} 100% 56%)`;
    }
    race.cars.forEach((c, i) => {
      if (c.gone) { this.dots[i]?.setAttribute('visibility', 'hidden'); return; }
      const [x, y] = this.project(c.car.x, c.car.z);
      this.dots[i]?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    });
    if (this.messageLeft > 0) {
      this.messageLeft -= dt;
      if (this.messageLeft <= 0) this.message.className = 'message';
    }
  }

  hide(): void {
    this.root.hidden = true;
  }
}
