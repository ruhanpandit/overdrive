/** Context, buses and a register of running sources so nothing can leak between races. */
export class Mixer {
  readonly ctx = new AudioContext({ latencyHint: 'interactive' });
  readonly master = this.ctx.createGain();
  readonly music = this.ctx.createGain();
  readonly effects = this.ctx.createGain();
  readonly noise: AudioBuffer;
  private readonly running = new Set<AudioScheduledSourceNode>();

  constructor() {
    const limit = this.ctx.createDynamicsCompressor();
    limit.threshold.value = -8;
    limit.ratio.value = 8;
    this.music.connect(this.master);
    this.effects.connect(this.master);
    this.master.connect(limit).connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  get sources(): number {
    return this.running.size;
  }

  begin<T extends AudioScheduledSourceNode>(n: T, at = 0, stopAt?: number): T {
    this.running.add(n);
    n.onended = () => { this.running.delete(n); n.disconnect(); };
    n.start(at);
    if (stopAt !== undefined) n.stop(stopAt);
    return n;
  }

  end(n: AudioScheduledSourceNode): void {
    try { n.stop(); } catch { /* already stopped */ }
    n.disconnect();
    this.running.delete(n);
  }
}
