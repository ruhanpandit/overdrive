import type { ThemeId } from '../data/tracks';
import { EngineVoice } from './engine';
import type { Mixer } from './mixer';
import { blip, burst, NoiseLoop } from './sfx';

/** One car as the camera hears it. */
export interface Heard { /** m/s */ speed: number; /** Metres from the camera. */ distance: number; /** m/s toward the camera. */ closing: number; /** -1 left to 1 right. */ pan: number; boost: boolean }

export interface SceneOptions { title: boolean; plate: boolean; indoors: boolean; recap: boolean }

/** Background air of each place: filter frequency, width and level. */
const AIR: Record<ThemeId, [freq: number, q: number, level: number]> = {
  city: [260, 0.5, 0.1], desert: [480, 0.8, 0.12], stadium: [700, 0.5, 0.1], harbor: [210, 0.7, 0.13], sky: [620, 0.9, 0.15],
  garden: [3400, 6, 0.05], polar: [540, 1.4, 0.16], reactor: [90, 1.6, 0.3], orbit: [120, 2, 0.2],
};

/** Engines, air and crowd under a cutscene, and the voice on top. */
export class SceneSounds {
  private cars: { engine: EngineVoice; pan: StereoPannerNode; idle: number }[] = [];
  private readonly air: NoiseLoop;
  private readonly crowd: NoiseLoop;
  private readonly boost: NoiseLoop;
  private readonly airLevel: number;
  private voice: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wasBoosting = false;
  private cheer = 0;
  private indoors = false;
  private t = 0;

  constructor(private readonly mix: Mixer, theme: ThemeId) {
    const [f, q, level] = AIR[theme];
    this.airLevel = level;
    this.air = new NoiseLoop(mix, 'bandpass', f, q);
    this.crowd = new NoiseLoop(mix, 'bandpass', 950, 0.7);
    this.boost = new NoiseLoop(mix, 'bandpass', 900, 1.1);
  }

  /** A new shot with these cars, nearest to the action first. True means electric. */
  shot(electric: boolean[], opts: SceneOptions): void {
    this.indoors = opts.indoors;
    this.dropCars();
    const { ctx } = this.mix;
    this.cars = electric.map((e, k) => {
      const pan = ctx.createStereoPanner();
      pan.connect(this.mix.effects);
      return { engine: new EngineVoice(this.mix, e, k ? 0.6 : 0.9, k ? 1.1 : 1, pan), pan, idle: k * 1.7 };
    });
    this.wasBoosting = false;
    if (opts.recap) this.cue('static');
    if (opts.title) {
      blip(this.mix, 98, 1.6, 0.4, 'sine', 41);
      burst(this.mix, 5200, 1.1, 0.22, 'bandpass');
    } else if (opts.plate) burst(this.mix, 3800, 0.28, 0.16, 'bandpass');
  }

  /** One sound effect by name. Some are a few notes spread over a second or two. */
  cue(what: string): void {
    const m = this.mix, later = (after: number, f: () => void) => this.due.push([this.t + after, f]);
    const hiss = (freq: number, dur: number, level: number, type: BiquadFilterType = 'bandpass') => burst(m, freq, dur, level, type);
    switch (what) {
      case 'applause': this.cheer = 1; break;
      case 'gasp': this.cheer = Math.min(this.cheer, 0.12); break;
      case 'theme': [392, 523, 659, 784].forEach((f, i) => later(i * 0.13, () => blip(m, f, 0.32, 0.13, 'sawtooth'))); break;
      case 'static': hiss(3200, 1.5, 0.13); later(0.5, () => hiss(2100, 0.9, 0.09)); break;
      case 'click': hiss(2400, 0.05, 0.4); blip(m, 1500, 0.03, 0.12); break;
      case 'tap': hiss(1500, 0.05, 0.35); blip(m, 420, 0.06, 0.14, 'triangle'); break;
      case 'paper': hiss(6200, 0.22, 0.3, 'highpass'); later(0.2, () => hiss(5200, 0.16, 0.22, 'highpass')); break;
      case 'tear': for (let i = 0; i < 6; i++) later(i * 0.07, () => hiss(4200 + i * 300, 0.09, 0.32, 'highpass')); break;
      case 'wrench': blip(m, 2100, 0.4, 0.11, 'triangle', 1900); hiss(3200, 0.07, 0.25); later(0.16, () => blip(m, 1700, 0.3, 0.07, 'triangle', 1600)); break;
      case 'ratchet': for (let i = 0; i < 11; i++) later(i * 0.075, () => hiss(2600, 0.03, 0.42)); break;
      case 'dog': blip(m, 520, 0.13, 0.11, 'sawtooth', 260); hiss(900, 0.1, 0.12); break;
      case 'ring': for (const d of [0, 0.5]) for (let i = 0; i < 9; i++) later(d + i * 0.042, () => blip(m, i % 2 ? 1480 : 1250, 0.05, 0.13, 'triangle')); break;
      case 'beep': blip(m, 980, 0.55, 0.16, 'sine'); break;
      case 'drip': blip(m, 900, 0.1, 0.2, 'sine', 1700); break;
      case 'steps': for (let i = 0; i < 2; i++) later(i * 0.56, () => hiss(1300, 0.17, 0.26)); break;
      case 'thump': blip(m, 85, 0.35, 0.55, 'sine', 38); hiss(500, 0.25, 0.35, 'lowpass'); break;
      case 'groan': blip(m, 130, 2, 0.22, 'sawtooth', 48); later(0.7, () => blip(m, 210, 1.4, 0.12, 'sawtooth', 70)); break;
      case 'creak': blip(m, 240, 0.5, 0.09, 'sawtooth', 330); break;
      case 'hose': hiss(4800, 3.4, 0.16, 'highpass'); break;
      case 'pour': hiss(1900, 2.4, 0.13); break;
      case 'hum': blip(m, 62, 5, 0.3, 'triangle'); break;
      case 'bird': blip(m, 2600, 0.12, 0.1, 'sine', 3400); later(0.16, () => blip(m, 2900, 0.1, 0.09, 'sine', 3700)); break;
    }
  }
  private due: [at: number, f: () => void][] = [];

  update(dt: number, heard: Heard[], top: number): void {
    this.t += dt;
    for (const x of this.due.filter(([at]) => at <= this.t)) x[1]();
    this.due = this.due.filter(([at]) => at > this.t);
    this.air.set(this.airLevel * (this.indoors ? 0.25 : 1) * (0.8 + 0.2 * Math.sin(this.t * 0.7)), 1 + 0.12 * Math.sin(this.t * 0.43));
    this.cheer = Math.max(0, this.cheer - dt / 7);
    this.crowd.set(this.cheer * (0.3 + 0.07 * Math.sin(this.t * 9) * Math.sin(this.t * 2.3)), 1 + this.cheer * 0.3);
    this.cars.forEach((c, k) => {
      const h = heard[k];
      if (!h) return c.engine.update(dt, 0, 0, false, 0);
      // Parked cars get an impatient foot now and then. Moving ones rise in pitch on the way in and fall on the way out.
      const rev = Math.max(0, Math.sin(this.t * 1.9 + c.idle) - 0.75) * 3.4, near = 1 / (1 + (h.distance / 14) ** 2);
      c.engine.update(dt, h.speed / top, h.speed < 1 ? rev : 0.75, h.boost, near * 0.75, 343 / (343 - Math.max(-90, Math.min(90, h.closing))));
      c.pan.pan.setTargetAtTime(h.pan * 0.8, this.mix.ctx.currentTime, 0.05);
    });
    const lead = heard[0], on = !!lead?.boost;
    this.boost.set(on ? 0.4 / (1 + (lead!.distance / 16) ** 2) : 0, 1.5);
    if (on && !this.wasBoosting) burst(this.mix, 2600, 0.6, 0.35, 'bandpass');
    this.wasBoosting = on;
  }

  /** Everything but the voice falls silent, for a moment when nothing is being filmed. */
  hush(): void {
    this.cars.forEach((c) => c.engine.update(0.016, 0, 0, false, 0));
    for (const l of [this.air, this.crowd, this.boost]) l.set(0);
    this.quiet();
  }

  say(buffer: AudioBuffer): void {
    this.quiet();
    const { ctx } = this.mix, src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buffer;
    gain.gain.value = 1.5;
    src.connect(gain).connect(this.mix.effects);
    this.mix.begin(src);
    this.voice = { src, gain };
  }

  /** What a line sounds like if its recording is missing: a radio click. */
  chirp(): void {
    blip(this.mix, 1250, 0.07, 0.09, 'triangle');
    burst(this.mix, 2200, 0.12, 0.09, 'bandpass');
  }

  /** Cuts the voice without a click. */
  quiet(): void {
    const v = this.voice;
    if (!v) return;
    const t = this.mix.ctx.currentTime;
    v.gain.gain.setTargetAtTime(0, t, 0.02);
    try { v.src.stop(t + 0.12); } catch { /* already over */ }
    this.voice = null;
  }

  private dropCars(): void {
    this.cars.forEach((c) => { c.engine.stop(); c.pan.disconnect(); });
    this.cars = [];
  }

  stop(): void {
    this.quiet();
    this.dropCars();
    for (const l of [this.air, this.crowd, this.boost]) l.stop();
  }
}
