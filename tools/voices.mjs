// Speaks every cutscene line and radio call into public/assets/voice/, and writes src/data/voiceLines.json (text and seconds per clip).
// The voice model is a build-time tool only: Kokoro (Apache-2.0), run on this computer. The game never loads it.
//   npm install kokoro-js --prefix <folder outside the project>     (about 400 MB, plus a 90 MB model on first use)
//   npm run script                                                  after editing transcript.txt
//   node tools/voices.mjs <that folder>                             needs ffmpeg
// Clips whose text and voice have not changed are kept. The work is shared between a few processes.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [home, part] = process.argv.slice(2);
if (!home) throw new Error('Give the folder where kokoro-js is installed.');
const OUT = 'public/assets/voice', LIST = 'src/data/voiceLines.json', PARTS = 4;
// Voice, speed, and pitch (1 is unchanged). "Juno off air" is the same person without the show in their voice: low, tired, a bit rough.
const VOICES = {
  Juno: ['bf_emma', 1.1, 1.03], 'Juno off air': ['bf_emma', 0.9, 0.87], Vega: ['af_heart', 1.12, 1], Onyx: ['bm_george', 0.94, 0.95], Kestrel: ['bm_fable', 0.98, 0.88],
  Prism: ['af_bella', 1.04, 1.05], Halo: ['am_michael', 0.88, 1], Sable: ['af_nicole', 1.14, 0.97], Vane: ['bm_lewis', 0.96, 0.98], Pell: ['am_puck', 1, 1.04], Unknown: ['af_nicole', 1, 0.8], 'Voice on the phone': ['af_sky', 1.08, 1],
};
/** Scenes and shots (counted from 1) in which the audience hears the other Juno. */
const OFF_AIR = { 'ep4-end': [2, 3, 4, 5], 'ep6-end': [13, 14, 15, 16, 20] };
const RADIO = 'highpass=f=300,lowpass=f=3800,equalizer=f=1700:t=q:w=1:g=4,acompressor=threshold=0.1:ratio=5';

const vite = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' });
const { SCENES, timing } = await vite.ssrLoadModule('/src/data/scenes.ts'), { STORY_EVENTS } = await vite.ssrLoadModule('/src/data/story.ts');
await vite.close();
const jobs = SCENES.flatMap((scene) => scene.shots.flatMap((shot, i) => timing(scene.id, shot, i).steps.filter((x) => x.line).map(({ clip, line }) => {
  const over = line.how ?? '', tone = over.startsWith('over the radio') || line.who === 'Unknown' || line.who === 'Voice on the phone' ? 'radio' : over === 'clip' ? 'clip' : over.startsWith('from under') ? 'muffled' : 'clear';
  return { id: clip, who: line.who === 'Juno' && OFF_AIR[scene.id]?.includes(i + 1) ? 'Juno off air' : line.who, text: line.says, tone };
}))).concat(STORY_EVENTS.flatMap((e) => e.radio.map((c) => ({ id: c.clip, who: c.who, text: c.says, tone: 'radio' }))));
// The model reads "T.B.C." well as letters, but trips over a few other spellings.
const spoken = (t) => t.replace(/T\.B\.C\.(?=[!?]|$)/g, 'T B C').replace(/T\.B\.C\.,?/g, 'T B C,').replace(/, um\./g, ', umm.').replace(/\bUm\./g, 'Umm.').replace(/, T\./g, ', Tee.').replace(/\.\.\.$/, '...');

const old = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {}, how = (j) => `${VOICES[j.who].join(' ')} ${j.tone}`, file = (id) => join(OUT, `${id}.mp3`);
const stale = jobs.filter((j) => !(old[j.id]?.text === j.text && old[j.id].voice === how(j) && existsSync(file(j.id))));
mkdirSync(OUT, { recursive: true });

if (part !== undefined) {
  const { KokoroTTS } = await import(pathToFileURL(join(resolve(home), 'node_modules/kokoro-js/dist/kokoro.js')).href);
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
  for (const j of stale.filter((_, i) => i % PARTS === +part)) {
    const [voice, speed, pitch] = VOICES[j.who], { audio, sampling_rate: rate } = await tts.generate(spoken(j.text), { voice, speed: speed / pitch });
    const tone = { radio: RADIO, clip: 'highpass=f=220,lowpass=f=5200,acompressor=threshold=0.12:ratio=3', muffled: 'lowpass=f=1500', clear: 'highpass=f=75' }[j.tone];
    const filter = `asetrate=${Math.round(rate * pitch)},aresample=${rate},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,${tone},loudnorm=I=-17:TP=-2,aresample=24000`;
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', '-', '-af', filter, '-c:a', 'libmp3lame', '-b:a', '40k', file(j.id)], { input: Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength) });
    if (r.status) throw new Error(String(r.stderr));
  }
  process.exit(0);
}
console.log(`${jobs.length} lines, ${stale.length} to record.`);
if (stale.length) {
  const codes = await Promise.all(Array.from({ length: Math.min(PARTS, stale.length) }, (_, k) => new Promise((done) => spawn(process.execPath, [process.argv[1], home, String(k)], { stdio: 'inherit' }).on('exit', done))));
  if (codes.some((c) => c)) throw new Error('A recording failed.');
}
// Constant bit rate, so size gives length.
writeFileSync(LIST, `${JSON.stringify(Object.fromEntries(jobs.map((j) => [j.id, { text: j.text, voice: how(j), seconds: +(statSync(file(j.id)).size / 5000).toFixed(2) }])), null, 1)}\n`);
const keep = new Set(jobs.map((j) => `${j.id}.mp3`));
for (const f of readdirSync(OUT)) if (!keep.has(f)) rmSync(join(OUT, f));
process.exit(0);
