import type { DeviceKind, MenuAction } from '../input/types';
import { h } from './dom';
import { Focus } from './focus';
import { hintBar } from './glyphs';

export interface Screen {
  name: string;
  el: HTMLElement;
  hints: { confirm?: string; back?: string; move?: string };
  back?: () => void;
  /** Runs when the last-used device changes. */
  onKind?: (k: DeviceKind) => void;
}

/** Shows one screen at a time and sends menu actions to it. */
export class Router {
  readonly focus = new Focus();
  current: Screen | null = null;
  kind: DeviceKind = 'keyboard';
  onSound: (s: 'move' | 'confirm' | 'back') => void = () => {};
  private readonly remembered = new Map<string, string>();
  private bar: HTMLElement = h('div');

  constructor(private readonly host: HTMLElement) {
    this.focus.onMove = () => this.onSound('move');
    host.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-nav]')) this.onSound('confirm'); }, true);
    // A click on empty space must not leave the page with nothing focused.
    host.addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest('[data-nav], input')) e.preventDefault(); });
  }

  show(s: Screen, remember = true): void {
    const last = this.focus.current?.dataset.nav;
    if (this.current && last) this.remembered.set(this.current.name, last);
    this.current = s;
    s.el.classList.add('screen', `screen-${s.name}`);
    s.el.dataset.screen = s.name;
    s.el.querySelector(':scope > .hints')?.remove();
    this.bar = hintBar(this.kind, s.hints);
    s.el.append(this.bar);
    this.host.replaceChildren(s.el);
    this.focus.setRoot(s.el, remember ? this.remembered.get(s.name) : null);
  }

  clear(): void {
    this.current = null;
    this.focus.current = null;
    this.host.replaceChildren();
  }

  setKind(k: DeviceKind): void {
    this.kind = k;
    const s = this.current;
    if (!s) return;
    const next = hintBar(k, s.hints);
    this.bar.replaceWith(next);
    this.bar = next;
    s.onKind?.(k);
  }

  handle(actions: MenuAction[]): void {
    for (const a of actions) {
      const s = this.current;
      if (!s) return;
      if (a === 'back') {
        if (s.back) { this.onSound('back'); s.back(); }
      } else this.focus.handle(a);
      // One screen change per frame, so a burst of presses cannot skip a screen.
      if (this.current !== s) return;
    }
  }
}
