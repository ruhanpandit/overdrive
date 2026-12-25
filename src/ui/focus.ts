import type { MenuAction } from '../input/types';

/**
 * Moves one visible focus around whatever is on screen. Items carry `data-nav`.
 * Items that also carry `data-adjust` take left and right for themselves.
 */
export class Focus {
  private root: HTMLElement | null = null;
  current: HTMLElement | null = null;
  onMove: () => void = () => {};
  private mouse = '';

  constructor() {
    window.addEventListener('pointermove', (e) => { this.mouse = `${e.clientX},${e.clientY}`; }, true);
  }

  setRoot(root: HTMLElement, preferred?: string | null): void {
    this.root = root;
    this.current = null;
    const items = this.items();
    this.set((preferred && items.find((i) => i.dataset.nav === preferred)) || items.find((i) => 'initial' in i.dataset) || items[0] || null, true);
    // Hidden pages may be shown later, so they get listeners too.
    for (const el of root.querySelectorAll<HTMLElement>('[data-nav]')) {
      el.onpointerenter = (e) => {
        // A new screen under a resting mouse is not the player pointing at something.
        if (e.pointerType !== 'touch' && this.mouse !== `${e.clientX},${e.clientY}`) this.set(el);
      };
      el.addEventListener('focus', () => this.set(el, true));
    }
  }

  items(): HTMLElement[] {
    return [...(this.root?.querySelectorAll<HTMLElement>('[data-nav]') ?? [])].filter((e) => e.offsetParent !== null || e.getClientRects().length > 0);
  }

  set(el: HTMLElement | null, quiet = false): void {
    if (!el || el === this.current) return;
    this.root?.querySelectorAll('.focused').forEach((f) => f.classList.remove('focused'));
    this.current = el;
    el.classList.add('focused');
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
    el.dispatchEvent(new CustomEvent('focused'));
    if (!quiet) this.onMove();
  }

  /** Returns true if the action was used. */
  handle(a: MenuAction): boolean {
    const el = this.current;
    if (!el) return false;
    if (a === 'confirm') { el.click(); return true; }
    if (a === 'back') return false;
    if ('adjust' in el.dataset && (a === 'left' || a === 'right')) {
      el.dispatchEvent(new CustomEvent('adjust', { detail: a === 'right' ? 1 : -1 }));
      this.onMove();
      return true;
    }
    const from = el.getBoundingClientRect(), fx = from.x + from.width / 2, fy = from.y + from.height / 2;
    const horizontal = a === 'left' || a === 'right', sign = a === 'right' || a === 'down' ? 1 : -1;
    let best: HTMLElement | null = null, score = Infinity, far: HTMLElement | null = null, farScore = -Infinity;
    for (const c of this.items()) {
      if (c === el) continue;
      const r = c.getBoundingClientRect(), dx = r.x + r.width / 2 - fx, dy = r.y + r.height / 2 - fy;
      const along = (horizontal ? dx : dy) * sign, across = Math.abs(horizontal ? dy : dx);
      // Overlapping on the cross axis counts as lined up, so wide rows reach narrow ones.
      const gap = horizontal ? Math.max(0, Math.max(r.top, from.top) - Math.min(r.bottom, from.bottom)) : Math.max(0, Math.max(r.left, from.left) - Math.min(r.right, from.right));
      if (along > 4) {
        const s = along + gap * 4 + across * 0.05;
        if (s < score && !(horizontal && gap > 0)) { score = s; best = c; }
      } else if (gap === 0 && -along > farScore) { farScore = -along; far = c; }
    }
    const next = best ?? far;
    if (next) this.set(next);
    return !!next;
  }
}
