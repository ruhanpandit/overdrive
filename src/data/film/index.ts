import { ep1 } from './ep1';
import { ep2 } from './ep2';
import { ep3 } from './ep3';
import { ep4 } from './ep4';
import { ep5 } from './ep5';
import { ep6 } from './ep6';
import type { Plan } from './lang';

/** Every directed shot, by scene. */
export const FILM: Record<string, Plan[]> = { ...ep1, ...ep2, ...ep3, ...ep4, ...ep5, ...ep6 };
