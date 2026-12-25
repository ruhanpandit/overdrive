export const smooth = (x: number): number => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** A few numbers on their way from one value to another. Asking for any moment gives the same answer every time. */
export class Tween {
  private from: number[];
  private to: number[];
  private t0 = 0;
  private dur = 0;
  linear = false;
  constructor(...value: number[]) { this.from = this.to = value; }

  get goal(): readonly number[] { return this.to; }
  get ends(): number { return this.t0 + this.dur; }
  part(t: number): number { const x = this.dur > 0 ? (t - this.t0) / this.dur : 1; return this.linear ? Math.min(1, Math.max(0, x)) : smooth(x); }
  value(t: number): number[] { const k = this.part(t); return this.to.map((b, i) => { const a = this.from[i] ?? b; return a + (b - a) * k; }); }
  one(t: number): number { return this.value(t)[0]!; }
  /** Starts from wherever it is at `t`. */
  set(t: number, to: number[], dur = 0): void { this.from = this.value(t); this.to = to; this.t0 = t; this.dur = dur; }
}
