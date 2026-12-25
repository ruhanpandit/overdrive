import { TRACKS } from '../../src/data/tracks';
import { describe, expect, it } from 'vitest';
import { composeSong, SONG_RATE } from '../../src/audio/song';

describe('generated music', () => {
  for (const theme of TRACKS.map((t) => t.theme)) it(`${theme} loops without a seam, clipping or silence`, () => {
    const t = performance.now(), [l, r] = composeSong(theme), took = performance.now() - t;
    expect(took).toBeLessThan(8000);
    expect(l.length / SONG_RATE).toBeGreaterThan(25);
    let peak = 0, sum = 0, jump = 0;
    for (let i = 0; i < l.length; i++) {
      peak = Math.max(peak, Math.abs(l[i]!), Math.abs(r[i]!));
      sum += l[i]! ** 2;
      if (i) jump = Math.max(jump, Math.abs(l[i]! - l[i - 1]!));
    }
    expect(peak).toBeLessThan(0.99);
    expect(Math.sqrt(sum / l.length)).toBeGreaterThan(0.04);
    // The step across the loop point is no bigger than steps inside it.
    expect(Math.abs(l[0]! - l.at(-1)!)).toBeLessThanOrEqual(jump);
    console.log(theme, Math.round(took), 'ms', peak.toFixed(2), Math.sqrt(sum / l.length).toFixed(3));
  });
});
