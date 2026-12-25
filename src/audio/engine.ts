import type { Mixer } from './mixer';

const GEARS = [0, 0.13, 0.27, 0.43, 0.61, 0.8, 1.02];

/** One car's motor. Petrol cars step through six gears; the electric one is a rising whine. */
export class EngineVoice {
  private readonly gain: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly oscs: { osc: OscillatorNode; ratio: number }[] = [];
  private readonly nodes: AudioNode[] = [];
  private gear = 1;
  private rpm = 0.2;
  private shift = 0;

  constructor(private readonly mix: Mixer, private readonly electric: boolean, private readonly level: number, pitch = 1, out: AudioNode = mix.effects) {
    const { ctx } = mix;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = electric ? 0.7 : 2.5;
    const shaper = ctx.createWaveShaper(), curve = new Float32Array(257);
    for (let i = 0; i < 257; i++) curve[i] = Math.tanh(((i - 128) / 128) * (electric ? 1.2 : 2.6));
    shaper.curve = curve;
    const layers: [OscillatorType, number, number][] = electric
      ? [['sine', 1, 0.5], ['triangle', 2.02, 0.2], ['sine', 3.01, 0.1], ['sawtooth', 0.25, 0.1]]
      : [['sawtooth', 1, 0.4], ['sawtooth', 1.007, 0.3], ['square', 0.5, 0.35], ['triangle', 1.5, 0.2]];
    for (const [type, ratio, g] of layers) {
      const osc = ctx.createOscillator(), level = ctx.createGain();
      osc.type = type;
      level.gain.value = g;
      osc.connect(level).connect(shaper);
      mix.begin(osc);
      this.oscs.push({ osc, ratio: ratio * pitch });
      this.nodes.push(osc, level);
    }
    shaper.connect(this.filter).connect(this.gain).connect(out);
    this.nodes.push(shaper, this.filter, this.gain);
  }

  /** `speed` is a fraction of top speed. `bend` shifts the pitch of a car going past. */
  update(dt: number, speed: number, throttle: number, boost: boolean, volume = 1, bend = 1): void {
    const t = this.mix.ctx.currentTime, v = Math.max(0, speed);
    let base: number, cut: number, vol: number;
    if (this.electric) {
      base = 110 + v * 900 + (boost ? 60 : 0);
      cut = 1200 + v * 4200;
      vol = (0.1 + v * 0.12) * (0.55 + throttle * 0.45);
    } else {
      if (v > GEARS[this.gear]! && this.gear < 6) { this.gear++; this.shift = 0.12; } else if (this.gear > 1 && v < GEARS[this.gear - 1]! - 0.03) this.gear--;
      const lo = GEARS[this.gear - 1]!, hi = GEARS[this.gear]!;
      // Below first gear's range the throttle alone revs the motor, which is what the grid sounds like.
      const want = v < 0.02 ? 0.18 + throttle * 0.55 : 0.36 + 0.64 * Math.min(1.05, Math.max(0, (v - lo) / (hi - lo)));
      this.rpm += (want - this.rpm) * (1 - Math.exp(-14 * dt));
      this.shift = Math.max(0, this.shift - dt);
      base = 38 + this.rpm * 132 + (boost ? 10 : 0);
      cut = 260 + this.rpm * 1500 + throttle * 900 + (boost ? 900 : 0);
      vol = (0.1 + this.rpm * 0.09) * (0.5 + throttle * 0.5) * (this.shift > 0 ? 0.45 : 1);
    }
    for (const { osc, ratio } of this.oscs) osc.frequency.setTargetAtTime(base * ratio * bend, t, 0.02);
    this.filter.frequency.setTargetAtTime(cut, t, 0.04);
    this.gain.gain.setTargetAtTime(vol * this.level * volume, t, 0.03);
  }

  stop(): void {
    this.oscs.forEach((o) => this.mix.end(o.osc));
    this.nodes.forEach((n) => n.disconnect());
  }
}
