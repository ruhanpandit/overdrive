import { Group, Mesh } from 'three';
import { PALETTE } from '../palette';
import { at, Builder, type Finish } from '../surface';
import type { SceneryContext } from './index';
import { cornerProps, modelInstances } from './instances';
import { buildingMesh, Facade, unitBox, unitCylinder, windowMaterial, type BuildingSpec } from './windows';

const dark: Finish = { color: 0x15111f, rough: 0.5, metal: 0.4 };

export function buildCity(ctx: SceneryContext): Group {
  const { placer, density, models } = ctx, { rng, track, ground } = placer, group = new Group();
  const boxes: BuildingSpec[] = [], rounds: BuildingSpec[] = [];
  const add = (x: number, y: number, z: number, yaw: number, size: number, h: number) => {
    const round = rng() < 0.34, facade = round ? (rng() < 0.6 ? Facade.Grid : Facade.Bands) : [Facade.Grid, Facade.Bands, Facade.Chevron, Facade.Fins][Math.floor(rng() * 4)]!;
    // A square of this side fits inside the claimed radius.
    const w = round ? size * 1.9 : size * 1.38;
    (round ? rounds : boxes).push({ x, y: y - 6, z, yaw, w, h: h + 6, d: w, facade, seed: rng() });
  };

  // Original towers take the front row where they are available, then the shader towers fill in.
  const originals = models.buildings;
  const slots = originals.map(() => [] as { x: number; y: number; z: number; yaw: number; scale: number }[]);
  placer.along(20, () => 4.5 + rng() * 4, () => 8 + rng() * 5, (s, r) => {
    if (originals.length && rng() < 0.75) {
      const pick = Math.floor(rng() * originals.length), o = originals[pick]!;
      slots[pick]!.push({ x: s.x, y: s.y - 0.4, z: s.z, yaw: s.yaw + Math.floor(rng() * 4) * Math.PI / 2, scale: r / o.radius });
    } else add(s.x, s.y, s.z, s.yaw, r, 26 + rng() * 52);
  });
  // The team's spire stands over the skyline as a landmark.
  const spire = models.props.spire, spires: { x: number; y: number; z: number; yaw: number; scale: number }[] = [];
  if (spire) placer.along(260, () => 30, () => 13, (s, r) => spires.push({ x: s.x, y: s.y - 0.5, z: s.z, yaw: s.yaw, scale: r / spire.radius }));
  placer.along(24 / density, () => 26 + rng() * 26, () => 10 + rng() * 6, (s, r) => add(s.x, s.y, s.z, s.yaw, r, 45 + rng() * 75));
  placer.along(48 / density, () => 75 + rng() * 60, () => 14 + rng() * 9, (s, r) => add(s.x, s.y, s.z, s.yaw + rng(), r, 70 + rng() * 110));

  originals.forEach((o, i) => {
    if (slots[i]!.length) group.add(modelInstances(o, slots[i]!, ctx.surface));
  });
  if (spire && spires.length) group.add(modelInstances(spire, spires, ctx.surface));
  const barriers = cornerProps(ctx, 'barrier', 1.35, 4.5, 2.6);
  if (barriers) group.add(barriers);
  const mat = windowMaterial();
  if (boxes.length) group.add(buildingMesh(unitBox(), mat, boxes, false));
  if (rounds.length) group.add(buildingMesh(unitCylinder(), mat, rounds, true));

  // Striped portal arches over the road, straight from the original city.
  const pink: Finish = { color: PALETTE.windowPink, glow: 0.8 }, blue: Finish = { color: PALETTE.windowBlue, glow: 0.8 };
  const arches = new Builder();
  const every = Math.round(track.n / 7);
  for (let k = 0; k < 7; k++) {
    const i = Math.round(every * (k + 0.55)) % track.n, s = track.samples[i]!;
    if (Math.abs(s.k) > 1 / 90) continue;
    const half = s.w / 2 + 2.4, m = at(s.x, s.y, s.z, Math.atan2(s.tx, s.tz));
    for (const side of [-1, 1]) {
      arches.box(1.6, 15, 3.4, dark, m.clone().multiply(at(side * half, 6.5, 0)));
      for (const [z, f] of [[-1.1, pink], [0, blue], [1.1, pink]] as const) {
        arches.box(0.12, 12, 0.7, f, m.clone().multiply(at(side * (half - 0.82), 7.4, z)));
      }
      arches.box(0.1, 12, 0.5, side > 0 ? pink : blue, m.clone().multiply(at(side * half, 7.4, -1.72, 0, 0, 0)));
    }
    arches.box(half * 2 + 1.6, 1.6, 3.4, dark, m.clone().multiply(at(0, 14.4, 0)));
    for (const [z, f] of [[-1.1, pink], [0, blue], [1.1, pink]] as const) arches.box(half * 2 - 1.6, 0.12, 0.7, f, m.clone().multiply(at(0, 13.56, z)));
    for (const [y, f] of [[14.05, blue], [14.75, pink]] as const) arches.box(half * 2 + 1, 0.4, 0.1, f, m.clone().multiply(at(0, y, -1.75)));
  }

  // Lamp posts and bollards close to the wall sell the speed.
  const small = new Builder();
  const post = Math.round(26 / track.ds);
  for (let i = 0; i < track.n; i += post) for (const side of [-1, 1]) {
    const s = track.samples[(i + (side > 0 ? post >> 1 : 0)) % track.n]!, d = side * (s.w / 2 + 2.2);
    const x = s.x - s.tz * d, z = s.z + s.tx * d;
    if (ground.clearance(x, z) < 1.8) continue;
    const m = at(x, s.y, z, Math.atan2(s.tx, s.tz));
    small.box(0.22, 7.4, 0.22, dark, m.clone().multiply(at(0, 3.2, 0)));
    small.box(1.9, 0.16, 0.3, dark, m.clone().multiply(at(side * 0.85, 6.9, 0)));
    small.box(1.5, 0.07, 0.2, { color: side > 0 ? PALETTE.cyan : PALETTE.windowPink, glow: 2.6 }, m.clone().multiply(at(side * 0.95, 6.79, 0)));
  }
  if (!arches.empty) group.add(new Mesh(arches.build(), ctx.surface));
  group.add(new Mesh(small.build(), ctx.surface));
  return group;
}
