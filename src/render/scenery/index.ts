import type { Group, Object3D, Texture } from 'three';
import type { ThemeId } from '../../data/tracks';
import type { Models } from '../models';
import type { Theme } from '../palette';
import type { SurfaceMaterial } from '../surface';
import type { Placer } from './place';
import { buildCity } from './city';
import { buildDesert } from './desert';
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

export function buildScenery(theme: ThemeId, ctx: SceneryContext): Group | Object3D {
  if (theme === 'desert') return buildDesert(ctx);
  if (theme === 'stadium') return buildStadium(ctx);
  return buildCity(ctx);
}
