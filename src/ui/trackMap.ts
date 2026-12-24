import { buildTrack, type Track } from '../sim/track';
import type { TrackDef, TrackId } from '../data/tracks';

const cache = new Map<TrackId, Track>();
export function trackOf(def: TrackDef): Track {
  if (!cache.has(def.id)) cache.set(def.id, buildTrack(def.points));
  return cache.get(def.id)!;
}

export interface MapShape { path: string; viewBox: string; project: (x: number, z: number) => [number, number]; start: { x: number; y: number; angle: number } }

/** Track outline seen from above with +Z up. Facing +Z, right is -X, so X is mirrored to match the road. */
export function mapShape(t: Track): MapShape {
  const xs = t.samples.map((s) => -s.x), ys = t.samples.map((s) => -s.z), pad = 34;
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x0, hh = Math.max(...ys) + pad - y0;
  const project = (x: number, z: number): [number, number] => [-x, -z];
  let path = '';
  for (let i = 0; i < t.n; i += 4) {
    const [x, y] = project(t.samples[i]!.x, t.samples[i]!.z);
    path += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  const s = t.samples[0]!, [sx, sy] = project(s.x, s.z);
  return { path: `${path}Z`, viewBox: `${x0} ${y0} ${w} ${hh}`, project, start: { x: sx, y: sy, angle: (Math.atan2(-s.tz, -s.tx) * 180) / Math.PI } };
}
