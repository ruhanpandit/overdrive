import type { Theme } from '../data/film/lang';
import type { Mixer } from './mixer';

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** Beats a minute, and beats before it starts again. */
const TIME: Record<Exclude<Theme, 'none'>, [bpm: number, beats: number]> = { drive: [132, 32], drums: [132, 8], studio: [150, 16], bay: [74, 32], bayoff: [74, 32], bay2: [74, 32], band: [82, 32] };
const DRIVE = [33, 33, 29, 31], SHOW = [[72, 76, 79, 84], [77, 81, 84, 81], [79, 83, 86, 83], [84, 79, 76, 72]];
/** Eight bars of picking: G, Em, C, D, G, Bm, C, G. */
const CHORDS = [[43, 59, 62, 67], [40, 59, 64, 67], [48, 60, 64, 67], [50, 57, 62, 66], [43, 59, 62, 71], [47, 59, 62, 66], [48, 60, 64, 72], [43, 59, 62, 67]], PICK = [0, 2, 1, 3, 2, 1, 3, 2];
const TUNE: [beat: number, note: number][] = [[0, 71], [1.5, 74], [2, 76], [4, 74], [6, 71], [8, 72], [9.5, 71], [10, 67], [12, 69], [14, 66], [16, 71], [17.5, 74], [18, 79], [20, 78], [22, 74], [24, 76], [26, 72], [28, 71], [30, 67]];

/** The music of the cutscenes, played note by note so it can start and stop on a word. */
export class Score {
  private readonly out: GainNode;
  private bus: GainNode;
  private theme: Theme = 'none';
  private from = 0;
  private beat = 0;
  private readonly strings = new Map<number, AudioBuffer>();

  constructor(private readonly mix: Mixer) { this.out = mix.ctx.createGain(); this.out.connect(mix.master); this.bus = this.fresh(1); }
  private fresh(level: number): GainNode { const g = this.mix.ctx.createGain(); g.gain.value = level; g.connect(this.out); return g; }
  set volume(v: number) { this.out.gain.setTargetAtTime(v, this.mix.ctx.currentTime, 0.02); }
  get playing(): Theme { return this.theme; }

  /** Stops dead, mid note, and starts the new theme from its first bar. Asking for what is already playing changes nothing. */
  play(theme: Theme): void {
    if (theme === this.theme) return;
    const { ctx } = this.mix, old = this.bus, more = this.theme.startsWith('bay') && theme.startsWith('bay');
    this.theme = theme;
    // A second guitar joins the first in the middle of the tune.
    if (more) return;
    old.gain.cancelScheduledValues(ctx.currentTime);
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    setTimeout(() => old.disconnect(), 400);
    this.bus = this.fresh(1);
    this.from = ctx.currentTime + 0.05;
    this.beat = 0;
  }
  level(v: number): void { this.bus.gain.setTargetAtTime(v, this.mix.ctx.currentTime, 0.25); }

  update(): void {
    if (this.theme === 'none') return;
    const [bpm, beats] = TIME[this.theme], { ctx } = this.mix, step = 60 / bpm / 4;
    // After a pause there is nothing to catch up on.
    if (this.from + this.beat * step < ctx.currentTime - 0.3) this.from = ctx.currentTime - this.beat * step + 0.03;
    for (; this.from + this.beat * step < ctx.currentTime + 0.18; this.beat++) this.sixteenth(this.beat % (beats * 4), Math.max(ctx.currentTime, this.from + this.beat * step), step);
  }

  private sixteenth(i: number, t: number, s: number): void {
    const { theme } = this, bar = Math.floor(i / 16), q = i % 16;
    if (theme === 'drive' || theme === 'drums') {
      if (q % 4 === 0) this.kick(t, 0.5);
      if (q % 8 === 4) this.hiss(t, 0.13, 1900, 0.3);
      if (q % 2 === 0) this.hiss(t, 0.035, 8200, q % 4 === 2 ? 0.12 : 0.05);
      if (theme === 'drums') return;
      const root = DRIVE[bar % 4]!;
      this.tone(t, root + (q % 4 === 3 ? 12 : 0), s * 0.9, 0.16, 'sawtooth', 620);
      this.tone(t, root + 24 + [0, 7, 12, 15, 19, 15, 12, 7][i % 8]!, s * 1.1, 0.05, 'sawtooth', 2600);
      if (q === 0 && bar % 2 === 0) this.tone(t, root + 36 + [7, 3][(bar / 2) % 2]!, s * 22, 0.055, 'square', 1500);
    } else if (theme === 'studio') {
      // Four bars, much too pleased with itself.
      if (q % 8 === 0) this.kick(t, 0.32);
      if (q % 8 === 4) this.hiss(t, 0.09, 2400, 0.22);
      const c = SHOW[bar % 4]!;
      if (q % 2 === 0) this.tone(t, c[(q / 2) % 4]!, s * 1.8, 0.075, 'square', 3400);
      if (q % 4 === 0) this.tone(t, c[0]! - (q % 8 ? 17 : 24), s * 2.4, 0.13, 'triangle', 900);
      if (q === 12) for (const n of c) this.tone(t, n + 12, s * 3, 0.02, 'triangle', 5000);
    } else {
      const c = CHORDS[bar % 8]!;
      if (q % 2 === 0) this.pluck(t, c[PICK[q / 2]!]! + (theme === 'bayoff' && i === 28 ? 1 : 0), q ? 0.2 : 0.3); // One wrong note, once round the tune.
      if (theme === 'bay2' || theme === 'band') for (const [b, n] of TUNE) if (Math.round(b * 4) === i) this.pluck(t, n, 0.26);
      if (theme !== 'band') return;
      if (q === 0 || q === 10) this.kick(t, 0.3);
      if (q % 8 === 4) this.hiss(t, 0.16, 1500, 0.12);
      if (q % 4 === 2) this.hiss(t, 0.04, 7000, 0.05);
      if (q === 0 || q === 8) this.tone(t, c[0]! - (c[0]! > 44 ? 12 : 0), s * 6, 0.2, 'triangle', 500);
      if (q === 0) for (const n of c.slice(1)) this.tone(t, n, s * 17, 0.022, 'sawtooth', 900, 0.4);
    }
  }
  private tone(t: number, midi: number, dur: number, level: number, type: OscillatorType, cut: number, attack = 0.006): void {
    const { ctx } = this.mix, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type; o.frequency.value = hz(midi); f.type = 'lowpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.02, dur));
    o.connect(f).connect(g).connect(this.bus);
    this.mix.begin(o, t, t + dur + 0.05);
  }
  private kick(t: number, level: number): void {
    const { ctx } = this.mix, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g).connect(this.bus);
    this.mix.begin(o, t, t + 0.26);
  }
  private hiss(t: number, dur: number, freq: number, level: number): void {
    const { ctx } = this.mix, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = this.mix.noise; f.type = freq > 5000 ? 'highpass' : 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(this.bus);
    this.mix.begin(n, t, t + dur + 0.02);
  }
  /** A string: noise going round a loop as long as the note, a little duller every time. */
  private pluck(t: number, midi: number, level: number): void {
    const { ctx } = this.mix;
    let b = this.strings.get(midi);
    if (!b) {
      const rate = ctx.sampleRate, n = Math.round(rate / hz(midi)), d = (b = ctx.createBuffer(1, Math.round(rate * 2.4), rate)).getChannelData(0), ring = new Float32Array(n);
      let low = 0;
      for (let i = 0; i < n; i++) { low += (Math.random() * 2 - 1 - low) * 0.45; ring[i] = low; }
      for (let i = 0; i < d.length; i++) { const k = i % n, next = ring[(k + 1) % n]!; d[i] = ring[k]!; ring[k] = (ring[k]! + next) * 0.4982; }
      this.strings.set(midi, b);
    }
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; g.gain.value = level * 2;
    src.connect(g).connect(this.bus);
    this.mix.begin(src, t);
  }
  stop(): void { this.play('none'); this.out.gain.setTargetAtTime(0, this.mix.ctx.currentTime, 0.05); setTimeout(() => this.out.disconnect(), 500); }
}
