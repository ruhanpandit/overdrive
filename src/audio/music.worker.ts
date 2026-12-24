import type { ThemeId } from '../data/tracks';
import { composeSong } from './song';

self.onmessage = (e: MessageEvent<ThemeId>) => {
  const [l, r] = composeSong(e.data);
  (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage([l, r], [l.buffer, r.buffer]);
};
