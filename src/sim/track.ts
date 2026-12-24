import type { TrackPoint } from '../data/tracks';

export interface Sample {
  x: number; z: number; y: number;
  /** Full road width, wall to wall. */
  w: number;
  /** Unit tangent. */
  tx: number; tz: number;
  grade: number;
  /** Curvature, positive for left turns. */
  k: number;
}

export interface Track {
  length: number;
  /** Number of samples. */
  n: number;
  /** Distance between samples. */
  ds: number;
  samples: Sample[];
}

/** Result slot for `locate`, reused so the sim step allocates nothing. */
export interface Location {
  i: number;
  /** Lateral offset, positive to the right of the centreline. */
  d: number;
  /** Continuous sample position: i plus the fraction along the tangent. */
  u: number;
}

const SUBDIVISIONS = 200;

/** Closed centripetal Catmull-Rom through the points, resampled at even spacing. */
export function buildTrack(points: TrackPoint[], step = 2): Track {
  const count = points.length;
  const raw: number[][] = [];
  const mix = (a: number[], b: number[], ta: number, tb: number, u: number) =>
    a.map((v, j) => v + ((b[j]! - v) * (u - ta)) / (tb - ta));
  for (let i = 0; i < count; i++) {
    const p = [points[(i - 1 + count) % count]!, points[i]!, points[(i + 1) % count]!, points[(i + 2) % count]!];
    const t = [0, 0, 0, 0] as [number, number, number, number];
    for (let k = 1; k < 4; k++) {
      t[k] = t[k - 1]! + Math.sqrt(Math.hypot(p[k]![0] - p[k - 1]![0], p[k]![1] - p[k - 1]![1]));
    }
    for (let s = 0; s < SUBDIVISIONS; s++) {
      const u = t[1] + ((t[2] - t[1]) * s) / SUBDIVISIONS;
      const a1 = mix(p[0]!, p[1]!, t[0], t[1], u);
      const a2 = mix(p[1]!, p[2]!, t[1], t[2], u);
      const a3 = mix(p[2]!, p[3]!, t[2], t[3], u);
      raw.push(mix(mix(a1, a2, t[0], t[2], u), mix(a2, a3, t[1], t[3], u), t[1], t[2], u));
    }
  }

  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1]!, b = raw[i % raw.length]!;
    cum[i] = cum[i - 1]! + Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
  }
  const length = cum[raw.length]!;
  const n = Math.round(length / step);
  const samples: Sample[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = (i * length) / n;
    while (cum[j + 1]! < d) j++;
    const f = (d - cum[j]!) / (cum[j + 1]! - cum[j]!);
    const a = raw[j]!, b = raw[(j + 1) % raw.length]!;
    const at = (q: number) => a[q]! + (b[q]! - a[q]!) * f;
    samples.push({ x: at(0), z: at(1), y: at(2), w: at(3), tx: 0, tz: 1, grade: 0, k: 0 });
  }
  for (let i = 0; i < n; i++) {
    const s = samples[i]!, a = samples[(i - 1 + n) % n]!, b = samples[(i + 1) % n]!;
    const h = Math.hypot(b.x - a.x, b.z - a.z);
    s.tx = (b.x - a.x) / h;
    s.tz = (b.z - a.z) / h;
    s.grade = (b.y - a.y) / h;
  }
  for (let i = 0; i < n; i++) {
    const a = samples[(i - 3 + n) % n]!, b = samples[(i + 3) % n]!;
    samples[i]!.k = Math.atan2(a.tz * b.tx - a.tx * b.tz, a.tx * b.tx + a.tz * b.tz) / ((6 * length) / n);
  }
  return { length, n, ds: length / n, samples };
}

/** Samples searched either side of the hint. */
const WINDOW = 15;

/** Nearest sample to a point. Pass hint -1 to search the whole track (after a teleport). */
export function locate(track: Track, x: number, z: number, hint: number, out: Location): Location {
  const { samples, n } = track;
  let best = 0, bestD = Infinity;
  const from = hint < 0 ? 0 : hint - WINDOW;
  const to = hint < 0 ? n - 1 : hint + WINDOW;
  for (let q = from; q <= to; q++) {
    const i = q < 0 ? q + n : q >= n ? q - n : q;
    const s = samples[i]!;
    const dx = s.x - x, dz = s.z - z, d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = samples[best]!;
  out.i = best;
  out.d = (x - s.x) * -s.tz + (z - s.z) * s.tx;
  out.u = best + ((x - s.x) * s.tx + (z - s.z) * s.tz) / track.ds;
  return out;
}

export const wrapIndex = (i: number, n: number): number => ((i % n) + n) % n;

/** Interpolated sample at a fractional index. Writes into `out`. */
export function sampleAt(track: Track, u: number, out: Sample): Sample {
  const n = track.n, v = wrapIndex(u, n), i = Math.floor(v) % n, f = v - Math.floor(v);
  const a = track.samples[i]!, b = track.samples[(i + 1) % n]!;
  out.x = a.x + (b.x - a.x) * f;
  out.z = a.z + (b.z - a.z) * f;
  out.y = a.y + (b.y - a.y) * f;
  out.w = a.w + (b.w - a.w) * f;
  const tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f, h = Math.hypot(tx, tz) || 1;
  out.tx = tx / h;
  out.tz = tz / h;
  out.grade = a.grade + (b.grade - a.grade) * f;
  out.k = a.k + (b.k - a.k) * f;
  return out;
}

export const emptySample = (): Sample => ({ x: 0, z: 0, y: 0, w: 0, tx: 0, tz: 1, grade: 0, k: 0 });
