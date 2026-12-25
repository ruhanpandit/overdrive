// Speaks every cutscene line into public/assets/voice/, and writes src/data/voiceLines.json (text and seconds per clip).
// The voice model is a build-time tool only: Kokoro (Apache-2.0), run on this computer. The game never loads it.
//   npm install kokoro-js --prefix <folder outside the project>     (about 400 MB, plus a 90 MB model on first use)
//   node tools/voices.mjs <that folder> [clip id prefix]            needs ffmpeg
// Clips whose text and voice have not changed are kept.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [home, only = ''] = process.argv.slice(2);
if (!home) throw new Error('Give the folder where kokoro-js is installed.');
const OUT = 'public/assets/voice', LIST = 'src/data/voiceLines.json';
// Voice, speed, and pitch (1 is unchanged). Drivers talk over a radio; Juno and Vane have good microphones.
const VOICES = {
  Juno: ['bf_emma', 1.08, 1], Vega: ['af_heart', 1.05, 1], Onyx: ['bm_george', 0.94, 0.95], Kestrel: ['am_fenrir', 1, 0.93],
  Prism: ['af_bella', 1.06, 1.03], Halo: ['am_michael', 0.88, 1], Sable: ['af_nicole', 1.12, 0.97], Vane: ['bm_lewis', 0.98, 0.97], Unknown: ['af_nicole', 1, 0.84],
};

const vite = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' });
const { SCENES } = await vite.ssrLoadModule('/src/data/scenes.ts');
await vite.close();
const { KokoroTTS } = await import(pathToFileURL(join(resolve(home), 'node_modules/kokoro-js/dist/kokoro.js')).href);
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });

mkdirSync(OUT, { recursive: true });
const old = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {}, list = {};
for (const scene of SCENES) for (const [i, shot] of scene.shots.entries()) {
  if (!shot.line) continue;
  const id = `${scene.id}-${i}`, [who, text] = shot.line, [voice, speed, pitch] = VOICES[who], how = `${voice} ${speed} ${pitch}`, file = join(OUT, `${id}.mp3`);
  if (old[id]?.text === text && old[id].voice === how && existsSync(file) || !id.startsWith(only)) { if (old[id]) list[id] = old[id]; continue; }
  const { audio, sampling_rate: rate } = await tts.generate(text, { voice, speed: speed / pitch });
  const tone = who === 'Juno' || who === 'Vane' ? 'highpass=f=80' : 'highpass=f=260,lowpass=f=4600,equalizer=f=1800:t=q:w=1:g=3,acompressor=threshold=0.1:ratio=4';
  const filter = `asetrate=${Math.round(rate * pitch)},aresample=${rate},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,${tone},loudnorm=I=-17:TP=-2,aresample=24000`;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', '-', '-af', filter, '-c:a', 'libmp3lame', '-b:a', '48k', file], { input: Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength) });
  if (r.status) throw new Error(String(r.stderr));
  // Constant bit rate, so size gives length.
  list[id] = { text, voice: how, seconds: +(statSync(file).size / 6000).toFixed(2) };
  console.log(id, who, list[id].seconds, text);
}
if (!only) for (const f of readdirSync(OUT)) if (!list[f.replace('.mp3', '')]) rmSync(join(OUT, f));
writeFileSync(LIST, `${JSON.stringify(list, null, 1)}\n`);
process.exit(0);
