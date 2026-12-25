type Hair = 'quiff' | 'tail' | 'crest' | 'crop' | 'bob' | 'long' | 'short' | 'slick' | 'helmet' | 'bald';
export interface Look {
  body: number; visor: number; skin: number; hair: Hair; tint: number; height?: number; width?: number; suit?: boolean; beard?: boolean; glasses?: number; headset?: boolean;
  /** A long coat, in this colour, and a hood in the same cloth that can be up or down. */
  coat?: number; hood?: boolean;
  /** Shirt, tie and lapels of a suit. */
  dress?: [shirt: number, tie: number, lapel: number, glow: number];
  belt?: boolean; scar?: boolean; vest?: number; plain?: boolean; old?: boolean;
  /** Creases from the packet, or a season's worth of dirt. */
  wear?: 'folds' | 'dirt' | 'wreck';
  /** What is on or down to begin with, out of the things this person can put on and take off. */
  off?: string[];
  /** How much they move without being asked: hands while talking, and the head. */
  life?: number; talk?: number;
  /** Shoulders up round the ears. */
  hunch?: number;
}
const YOU: Look = { body: 0xcfccdf, visor: 0x19f0f0, skin: 0xb98a68, hair: 'helmet', tint: 0, life: 0.35, talk: 0 };
const SABLE: Look = { body: 0x8b879c, visor: 0xffffff, skin: 0xb07a58, hair: 'short', tint: 0xd9d6e4, coat: 0x565069, hood: true, belt: true, scar: true, off: ['hood'], talk: 0.6 };
const CREW: Look = { body: 0x3c4256, visor: 0x8b879c, skin: 0xa87650, hair: 'crop', tint: 0x2a2018, plain: true, talk: 0.5 };
const HALO: Look = { body: 0xd07a12, visor: 0xf000f0, skin: 0x8a5a3c, hair: 'helmet', tint: 0x17121a, height: 1.02, life: 0.7, talk: 0.1 };
export const LOOKS: Record<string, Look> = {
  You: YOU, YouNew: { ...YOU, wear: 'folds' }, YouWorn: { ...YOU, wear: 'dirt' }, YouWreck: { ...YOU, wear: 'wreck' },
  Juno: { body: 0xc8102e, visor: 0xffffff, skin: 0x9a6242, hair: 'quiff', tint: 0xf2eee4, suit: true, headset: true, dress: [0x15131c, 0xf5f2ff, 0xffffff, 0.1], talk: 1.3 },
  Vega: { body: 0x2c2838, visor: 0x59ff3c, skin: 0xc98f6a, hair: 'tail', tint: 0x1b1420, talk: 1 },
  Onyx: { body: 0x5a1fd0, visor: 0xf000f0, skin: 0x7d4e36, hair: 'crest', tint: 0x8d5cff, height: 1.04, life: 0.25, talk: 0.05 },
  Kestrel: { body: 0xb01030, visor: 0xffb43c, skin: 0xd9a585, hair: 'crop', tint: 0x7a2c14, height: 1.07, width: 1.2, beard: true, life: 0.6, talk: 0.35 },
  Prism: { body: 0x0d6e8c, visor: 0x19f0f0, skin: 0xe0b48f, hair: 'bob', tint: 0x14304a, height: 0.92, glasses: 0x19f0f0, life: 0.2, talk: 0 },
  Halo: HALO,
  /** The back of a head, once, with the helmet's visor up. */
  Sable: SABLE, SableThen: { ...SABLE, coat: undefined, hood: false, belt: false, scar: false, hair: 'long' }, SableSuit: { ...SABLE, coat: undefined, hood: false, hair: 'helmet', body: 0x9a97ae, visor: 0xd9d6e4 },
  Vane: { body: 0x15131c, visor: 0xc8102e, skin: 0xe4c4ae, hair: 'slick', tint: 0x9d9aa8, height: 1.05, coat: 0x15131c, suit: true, glasses: 0x0a0a0e, dress: [0xe8e4f0, 0xc8102e, 0x26222f, 0.04], life: 0.7, talk: 0.45 },
  Pell: { body: 0x4d5a74, visor: 0x8b879c, skin: 0xd8a988, hair: 'crop', tint: 0x3a2418, height: 0.97, headset: true, plain: true, hunch: 0.05, talk: 0.15 },
  Grace: { body: 0x2b3350, visor: 0xeceaf6, skin: 0x6b4430, hair: 'bob', tint: 0x17121a, vest: 0xff7a1c, plain: true },
  Morris: { body: 0x26304a, visor: 0xffb43c, skin: 0xc79372, hair: 'slick', tint: 0xb8b2a8, width: 1.15, plain: true, old: true },
  Guard: { body: 0x1b1f2e, visor: 0x8b879c, skin: 0xb98a68, hair: 'crop', tint: 0x1b1420, height: 1.08, width: 1.25, plain: true },
  Engraver: { body: 0x5a4a3a, visor: 0x8b879c, skin: 0xd8b49a, hair: 'bald', tint: 0xe4e0e8, plain: true, height: 0.95, old: true, glasses: 0x2a2430 },
  Aide: { body: 0x3a3f58, visor: 0x8b879c, skin: 0xc48a64, hair: 'bob', tint: 0x2a1a14, plain: true, height: 0.96 },
  /** An arm in a black sleeve, from off the edge of the picture. */
  Runner: { ...CREW, body: 0x17151d },
  CrewA: { ...CREW, coat: 0x54607e, hood: true }, CrewB: { ...CREW, body: 0xd8d4e6, skin: 0xe0b48f, tint: 0x8a5a2c }, CrewC: { ...CREW, coat: 0x7a4a34, hood: true, skin: 0x7d4e36 },
  KidA: { body: 0x3f9a58, visor: 0xffb43c, skin: 0xd9a585, hair: 'crop', tint: 0x8a3a1c, height: 0.6, plain: true }, KidB: { body: 0xd8a020, visor: 0xffb43c, skin: 0xd9a585, hair: 'bob', tint: 0x8a3a1c, height: 0.52, plain: true },
};
/** Whose lines a look speaks. */
export const AS: Record<string, string> = { YouNew: 'You', YouWorn: 'You', YouWreck: 'You', SableThen: 'Sable', SableSuit: 'Sable' };
/** Your suit is fresh out of the packet in the first episode and a wreck by the last. */
export const yourLook = (episode: number): string => (episode === 0 ? 'YouNew' : episode < 3 ? 'You' : episode < 5 ? 'YouWorn' : 'YouWreck');
