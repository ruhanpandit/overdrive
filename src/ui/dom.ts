type Child = Node | string | null | false;
type Props = Record<string, string | number | boolean | EventListener | undefined>;

/** Tiny element builder. `on*` props become listeners, `true` becomes an empty attribute. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}

export function svg(markup: string): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild as SVGSVGElement;
}

export function formatTime(t: number): string {
  if (!(t > 0) || !Number.isFinite(t)) return '-:--.---';
  const ms = Math.round(t * 1000), m = Math.floor(ms / 60000);
  return `${m}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}

export const ordinal = (n: number): string => ['', '1st', '2nd', '3rd', '4th', '5th', '6th'][n] ?? `${n}th`;
