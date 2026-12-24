import type { Mixer } from './mixer';

/** A filtered noise loop whose level follows the game: squeal, wind, scrape, boost. */
export class NoiseLoop {
  private readonly src: AudioBufferSourceNode;
  private readonly filter: BiquadFilterNode;
  private readonly gain: GainNode;
  constructor(private readonly mix: Mixer, type: BiquadFilterType, private readonly freq: number, q: number) {
    const { ctx } = mix;
    this.src = ctx.createBufferSource();
    this.src.buffer = mix.noise;
    this.src.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = type;
    this.filter.frequency.value = freq;
    this.filter.Q.value = q;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.src.connect(this.filter).connect(this.gain).connect(mix.effects);
    mix.begin(this.src);
  }
  set(level: number, pitch = 1): void {
    const t = this.mix.ctx.currentTime;
    this.gain.gain.setTargetAtTime(level, t, 0.05);
    this.filter.frequency.setTargetAtTime(this.freq * pitch, t, 0.05);
  }
  stop(): void {
    this.mix.end(this.src);
    this.filter.disconnect();
    this.gain.disconnect();
  }
}

export function blip(mix: Mixer, freq: number, dur: number, level: number, type: OscillatorType = 'square', to = freq): void {
  const { ctx } = mix, t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(mix.effects);
  mix.begin(o, t, t + dur + 0.02);
}

export function burst(mix: Mixer, freq: number, dur: number, level: number, type: BiquadFilterType = 'lowpass'): void {
  const { ctx } = mix, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = mix.noise;
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.3), t + dur);
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(mix.effects);
  mix.begin(s, t, t + dur + 0.02);
}
