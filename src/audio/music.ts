import type { ThemeId } from '../data/tracks';
import { SONG_RATE } from './song';

/** Builds a track's loop off the main thread. The result plays from a single looping source. */
export function renderSong(theme: ThemeId): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./music.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<[Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]>) => {
      const [l, r] = e.data, buffer = new AudioBuffer({ length: l.length, numberOfChannels: 2, sampleRate: SONG_RATE });
      buffer.copyToChannel(l, 0);
      buffer.copyToChannel(r, 1);
      worker.terminate();
      resolve(buffer);
    };
    worker.onerror = (e) => { e.preventDefault(); worker.terminate(); reject(new Error('music worker failed')); };
    worker.postMessage(theme);
  });
}
