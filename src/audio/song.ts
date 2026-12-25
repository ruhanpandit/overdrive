import type { ThemeId } from '../data/tracks';

/** Pure synthesis: no WebAudio, so it runs in a worker (and in Node). Each note costs only its own length. */

interface Song { bpm: number; /** MIDI root of the bass. */ root: number; /** Chord roots in semitones, two bars each. */ chords: [number, 'min' | 'maj'][]; lead: number[]; feel: 'arp' | 'gallop' | 'pulse' }

const SONGS: Record<ThemeId, Song> = {
  city: { bpm: 112, root: 33, chords: [[0, 'min'], [-4, 'maj'], [3, 'maj'], [-2, 'maj']], lead: [12, 15, 19, 22, 24, 22, 19, 15], feel: 'arp' },
  desert: { bpm: 100, root: 38, chords: [[0, 'min'], [5, 'min'], [-4, 'maj'], [-2, 'maj']], lead: [12, 19, 17, 15, 12, 15, 10, 12], feel: 'gallop' },
  stadium: { bpm: 126, root: 40, chords: [[0, 'min'], [-2, 'maj'], [-4, 'maj'], [-5, 'min']], lead: [24, 19, 15, 19, 22, 19, 15, 12], feel: 'pulse' },
  harbor: { bpm: 118, root: 36, chords: [[0, 'min'], [3, 'maj'], [-2, 'maj'], [-5, 'min']], lead: [12, 19, 24, 22, 19, 15, 17, 15], feel: 'gallop' },
  sky: { bpm: 108, root: 41, chords: [[0, 'maj'], [-3, 'min'], [-7, 'maj'], [-5, 'maj']], lead: [24, 19, 16, 12, 16, 19, 24, 28], feel: 'arp' },
  garden: { bpm: 96, root: 35, chords: [[0, 'min'], [-4, 'maj'], [-7, 'min'], [-2, 'maj']], lead: [15, 12, 19, 15, 22, 19, 24, 19], feel: 'arp' },
  polar: { bpm: 104, root: 37, chords: [[0, 'min'], [-2, 'maj'], [3, 'maj'], [-4, 'maj']], lead: [24, 22, 15, 19, 12, 15, 22, 19], feel: 'pulse' },
  reactor: { bpm: 132, root: 33, chords: [[0, 'min'], [1, 'maj'], [0, 'min'], [-2, 'maj']], lead: [12, 13, 12, 19, 18, 12, 15, 13], feel: 'gallop' },
  orbit: { bpm: 122, root: 38, chords: [[0, 'min'], [-4, 'maj'], [-2, 'maj'], [3, 'maj']], lead: [24, 15, 19, 26, 24, 19, 22, 15], feel: 'arp' },
};

export const SONG_RATE = 32000;
const BARS = 16;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

type Wave = 'saw' | 'square' | 'triangle';
interface Note { wave: Wave; freq: number; t: number; dur: number; peak: number; cut: [number, number]; attack?: number; pan?: number }

/** Every buffer is a ring of the loop length, so tails wrap onto the start and the loop has no seam. */
class Bus {
  readonly l: Float32Array;
  readonly r: Float32Array;
  constructor(readonly n: number) {
    this.l = new Float32Array(n);
    this.r = new Float32Array(n);
  }

  note({ wave, freq, t, dur, peak, cut, attack = 0.005, pan = 0 }: Note): void {
    const from = Math.round(t * SONG_RATE), count = Math.round(dur * SONG_RATE), dp = freq / SONG_RATE, k = 0.9;
    const gl = Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2 * peak, gr = Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2 * peak;
    let phase = 0, s1 = 0, s2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
    const blep = (p: number) => (p < dp ? 2 * (p / dp) - (p / dp) ** 2 - 1 : p > 1 - dp ? ((p - 1) / dp) ** 2 + 2 * ((p - 1) / dp) + 1 : 0);
    for (let i = 0; i < count; i++) {
      const q = i / count;
      if (i % 32 === 0) {
        g = Math.tan((Math.PI * cut[0] * (cut[1] / cut[0]) ** q) / SONG_RATE);
        a1 = 1 / (1 + g * (g + k));
        a2 = g * a1;
        a3 = g * a2;
      }
      let x: number;
      if (wave === 'triangle') x = 1 - 4 * Math.abs(phase - 0.5);
      else {
        x = 2 * phase - 1 - blep(phase);
        if (wave === 'square') { const h = (phase + 0.5) % 1; x -= 2 * h - 1 - blep(h); }
      }
      phase = (phase + dp) % 1;
      const v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1;
      s2 = 2 * v2 - s2;
      const up = Math.min(1, i / (attack * SONG_RATE)), down = q < 0.6 ? 1 : ((1 - q) / 0.4) ** 2, j = (from + i) % this.n;
      this.l[j]! += v2 * up * down * gl;
      this.r[j]! += v2 * up * down * gr;
    }
  }

  noise(t: number, dur: number, peak: number, low: number, high: number, seed: number, pan = 0): void {
    const from = Math.round(t * SONG_RATE), count = Math.round(dur * SONG_RATE), al = 1 - Math.exp((-2 * Math.PI * low) / SONG_RATE), ah = 1 - Math.exp((-2 * Math.PI * high) / SONG_RATE);
    let s = seed * 7919 + 1, lp = 0, hp = 0;
    for (let i = 0; i < count; i++) {
      s = (s * 16807) % 2147483647;
      lp += (s / 1073741823.5 - 1 - lp) * ah;
      hp += (lp - hp) * al;
      const v = (lp - hp) * peak * Math.exp((-6 * i) / count), j = (from + i) % this.n;
      this.l[j]! += v * (1 - pan * 0.5);
      this.r[j]! += v * (1 + pan * 0.5);
    }
  }

  kick(t: number): void {
    const from = Math.round(t * SONG_RATE), count = Math.round(0.3 * SONG_RATE);
    let phase = 0;
    for (let i = 0; i < count; i++) {
      const s = i / SONG_RATE;
      phase += (42 + 110 * Math.exp(-s * 32)) / SONG_RATE;
      const v = Math.sin(phase * 2 * Math.PI) * 0.8 * Math.exp(-s * 11) * Math.min(1, i / 40), j = (from + i) % this.n;
      this.l[j]! += v;
      this.r[j]! += v;
    }
  }
}

export function composeSong(theme: ThemeId): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const song = SONGS[theme], beat = 60 / song.bpm, bar = beat * 4, step = beat / 4, n = Math.round(BARS * bar * SONG_RATE);
  const drums = new Bus(n), synths = new Bus(n), lead = new Bus(n);
  for (let b = 0; b < BARS; b++) {
    const t0 = b * bar, [offset, quality] = song.chords[(b >> 1) % 4]!, root = song.root + offset, third = quality === 'min' ? 3 : 4, full = b >= 4;
    for (let s = 0; s < 16; s++) {
      const t = t0 + s * step, play = song.feel === 'gallop' ? s % 4 !== 1 : song.feel === 'pulse' || s % 8 !== 7;
      if (play) {
        const up = song.feel === 'arp' ? [0, 0, 12, 0, 7, 0, 12, 7][s % 8]! : song.feel === 'pulse' ? (s % 4 === 2 ? 12 : 0) : s % 4 === 3 ? 12 : 0;
        synths.note({ wave: 'saw', freq: hz(root + up), t, dur: step * 1.05, peak: 0.3, cut: [s % 4 === 0 ? 1700 : 1050, 190] });
        synths.note({ wave: 'square', freq: hz(root + up - 12), t, dur: step * 0.95, peak: 0.11, cut: [420, 120] });
      }
      if (full) drums.noise(t, s % 4 === 2 ? 0.14 : 0.045, s % 2 ? 0.07 : 0.13, 7000, 14000, b * 16 + s + 1, s % 2 ? 0.5 : -0.35);
    }
    for (let q = 0; q < 4; q++) {
      const t = t0 + q * beat;
      drums.kick(t);
      if (full && q % 2) {
        drums.noise(t, 0.3, 0.5, 900, 5200, b * 4 + q + 900);
        drums.note({ wave: 'triangle', freq: 190, t, dur: 0.13, peak: 0.28, cut: [2000, 300] });
      }
    }
    if (b % 2 === 0) [0, third, 7, 12].forEach((k, i) => [-0.09, 0.08].forEach((d) => {
      synths.note({ wave: 'saw', freq: hz(root + 24 + k + d), t: t0, dur: bar * 2 + 0.4, peak: 0.04, cut: [520 + (b % 8) * 90, 1600], attack: 0.5, pan: d < 0 ? -0.7 + i * 0.12 : 0.7 - i * 0.12 });
    }));
    if (b >= 8) for (let s = 0; s < 8; s++) {
      if ((b * 3 + s * 5) % 7 === 0) continue;
      const k = song.lead[(s + (b % 2) * 3) % 8]!, tuned = quality === 'maj' && k % 12 === 3 ? k + 1 : k;
      lead.note({ wave: 'square', freq: hz(root + 24 + tuned + 0.04), t: t0 + s * beat * 0.5, dur: beat * 0.4, peak: 0.055, cut: [2800, 700], pan: s % 2 ? 0.3 : -0.3 });
    }
  }
  // Dotted-eighth echoes, crossed between channels.
  const d = Math.round(beat * 0.75 * SONG_RATE), out: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] = [new Float32Array(n), new Float32Array(n)];
  const beatLen = beat * SONG_RATE;
  for (let i = 0; i < n; i++) {
    let l = lead.l[i]!, r = lead.r[i]!;
    for (let e = 1, g = 0.38; e <= 4; e++, g *= 0.45) {
      const j = (i - d * e + n * 4) % n;
      l += (e % 2 ? lead.r[j]! : lead.l[j]!) * g;
      r += (e % 2 ? lead.l[j]! : lead.r[j]!) * g;
    }
    // Everything but the drums ducks under the kick.
    const duck = 0.45 + 0.55 * Math.min(1, (i % beatLen) / (beatLen * 0.5));
    out[0][i] = Math.tanh((drums.l[i]! + (synths.l[i]! + l) * duck) * 0.85) * 0.8;
    out[1][i] = Math.tanh((drums.r[i]! + (synths.r[i]! + r) * duck) * 0.85) * 0.8;
  }
  return out;
}
