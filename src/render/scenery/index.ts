import type { Group, Object3D, Texture } from 'three';
import type { ThemeId } from '../../data/tracks';
import type { Models } from '../models';
import type { Theme } from '../palette';
import type { SurfaceMaterial } from '../surface';
import type { Placer } from './place';
import { buildCity } from './city';
import { buildClouds } from './clouds';
import { buildDesert } from './desert';
import { buildGarden } from './garden';
import { buildHarbor } from './harbor';
import { buildOrbit } from './orbit';
import { buildPolar } from './polar';
import { buildReactor } from './reactor';
import { buildStadium } from './stadium';

export interface SceneryContext {
  placer: Placer;
  colors: Theme;
  surface: SurfaceMaterial;
  /** 0..1, from the quality setting. */
  density: number;
  models: Models;
  emblem: Texture | null;
  /** Registers something to run every frame with elapsed seconds. */
  onFrame: (f: (t: number) => void) => void;
}

const BUILDERS: Record<ThemeId, (ctx: SceneryContext) => Group> = {
  city: buildCity, desert: buildDesert, stadium: buildStadium, harbor: buildHarbor, sky: buildClouds, garden: buildGarden, polar: buildPolar, reactor: buildReactor, orbit: buildOrbit,
};

export function buildScenery(theme: ThemeId, ctx: SceneryContext): Group | Object3D {
  return BUILDERS[theme](ctx);
}
