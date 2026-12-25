/** Spoken lines carry pause tags. They are silence: never read aloud, never shown. */
export const PAUSES = { 'short pause': 0.25, pause: 0.7, 'long pause': 1.5 } as const;
/** Pauses the script asks to be held for longer than usual, by clip. */
const HELD: Record<string, number> = { 'ep6-end-13-1': 3 };
const TAG = /\s*<(short pause|pause|long pause)>\s*/;

export interface Piece { /** Words up to the next pause. */ text: string; /** Silence after them, in seconds. */ rest: number }
export function pieces(says: string, clip = ''): Piece[] {
  const parts = says.split(TAG), out: Piece[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const tag = parts[i + 1] as keyof typeof PAUSES | undefined, rest = tag ? (tag === 'long pause' && HELD[clip]) || PAUSES[tag] : 0;
    // A line can open with a silence, which is a piece without words.
    if (parts[i] || !out.length && rest) out.push({ text: parts[i]!, rest }); else if (out.length) out.at(-1)!.rest += rest;
  }
  return out;
}
/** The words alone, for the screen. */
export const clean = (says: string): string => pieces(says).map((p) => p.text).join(' ').trim();

/** One recording: its length, and when each piece starts and ends in it. */
export interface Recording { text: string; voice: string; seconds: number; parts: [number, number][] }
/** Letters and digits only, so a phrase is found whatever its punctuation. */
const bare = (t: string): string => t.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Where a phrase starts and ends in a line, in seconds. Null if it is not there. */
export function phraseAt(says: string, phrase: string, parts: [number, number][]): [number, number] | null {
  const ps = pieces(says).map((p) => bare(p.text)), i = ps.join('').indexOf(bare(phrase));
  if (i < 0 || !bare(phrase)) return null;
  const at = (n: number, end: boolean) => {
    let from = 0;
    for (const [k, p] of ps.entries()) {
      if (!p) continue;
      if (n < from + p.length || end && n === from + p.length || k === ps.length - 1) { const [a, b] = parts[k]!; return a + ((b - a) * (n - from)) / Math.max(1, p.length); }
      from += p.length;
    }
    return 0;
  };
  return [at(i, false), at(i + bare(phrase).length, true)];
}
/** Used before a line has been recorded: about 2.8 words a second. */
export function guess(says: string, clip = ''): [number, number][] {
  let t = 0;
  return pieces(says, clip).map((p) => { const a = t, b = a + (p.text ? p.text.split(' ').length / 2.8 : 0); t = b + p.rest; return [a, b]; });
}
