// Speaks every cutscene line and radio call into public/assets/voice/, and writes src/data/voiceLines.json (text, length and pieces per clip).
// The voice model is a build-time tool only: Kokoro (Apache-2.0), run on this computer. The game never loads it.
//   npm install kokoro-js --prefix <folder outside the project>     (about 400 MB, plus a 90 MB model on first use)
//   npm run script                                                  after editing the transcript
//   node tools/voices.mjs <that folder>                             needs ffmpeg
// The model cannot pause on request, so a line is cut at each pause tag, the pieces are spoken separately, and real silence is put between them.
// Clips whose words, pauses and delivery have not changed are kept. The work is shared between a few processes.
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
  Juno: ['bf_emma', 1.1, 1.03], 'Juno off air': ['bf_emma', 0.9, 0.87], 'Juno between': ['bf_emma', 0.98, 0.94], Vega: ['af_heart', 1.12, 1], Onyx: ['bm_george', 0.94, 0.95], Kestrel: ['bm_fable', 0.98, 0.88],
  Prism: ['af_bella', 1.04, 1.05], Halo: ['am_michael', 0.88, 1], Sable: ['af_nicole', 1.14, 0.97], Vane: ['bm_lewis', 0.96, 0.98], Pell: ['am_puck', 1, 1.04], Unknown: ['af_nicole', 1, 0.8], 'Voice on the phone': ['af_sky', 1.08, 1],
};
/** Scenes and shots (counted from 1) in which the audience hears the other Juno. */
const OFF_AIR = { 'ep4-end': [2, 3, 4, 5], 'ep6-end': [13, 14, 15, 16] };
/** What the note after a name does to the voice: speed, pitch and loudness in dB. The first that fits is used. */
const DELIVERY = [
  [/starts as a whisper/, [[0.92, 0.97, -9], [1.05, 1, -4], [1.18, 1.06, 2], [1.24, 1.12, 5]]], [/building to a shout/, [[0.95, 0.97, -4], [1.08, 1, 0], [1.16, 1.06, 4]]],
  [/barely audible|almost no voice|very quiet/, [0.9, 0.98, -7]], [/voice goes|hoarse/, [0.88, 0.95, -5]], [/unsure/, [0.94, 1.01, -2]], [/quiet|softly|smaller|murmuring|whisper/, [0.93, 0.98, -4]],
  [/shouting|full volume|too loud/, [1.08, 1.05, 4]], [/voice rising/, [1.12, 1.05, 2]], [/instantly bright|working the room|committing/, [1.06, 1.04, 2]], [/too fast|rushing|^quick/, [1.16, 1.02, 0]],
  [/slowing|careful|stiff with shock|low, no expression|flat|after too long|after a moment|cracking|TV voice gone|very calm|steady|gently/, [0.92, 0.98, -1.5]], [/grinning|amused|relieved|trying not to smile|tutting/, [1.02, 1.02, 0]],
];
const RADIO = 'highpass=f=300,lowpass=f=3800,equalizer=f=1700:t=q:w=1:g=4,acompressor=threshold=0.1:ratio=5';
const TONES = { radio: RADIO, clip: 'highpass=f=220,lowpass=f=5200,acompressor=threshold=0.12:ratio=3', muffled: 'lowpass=f=1500', clear: 'highpass=f=75' };

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom', optimizeDeps: { noDiscovery: true } });
const { SCENES, clipOf } = await vite.ssrLoadModule('/src/data/scenes.ts'), { STORY_EVENTS } = await vite.ssrLoadModule('/src/data/story.ts'), { clean, pieces } = await vite.ssrLoadModule('/src/data/speech.ts');
await vite.close();
const lines = SCENES.flatMap((scene) => scene.shots.flatMap((shot, i) => shot.lines.map((line, k) => ({ id: clipOf(scene.id, i, k), ...line, who: line.who === 'Juno' && OFF_AIR[scene.id]?.includes(i + 1) ? 'Juno off air' : /between the two voices/.test(line.how ?? '') ? 'Juno between' : line.who, how: line.how ?? '' }))));
const toneOf = (l) => /over the radio/.test(l.how) || l.who === 'Unknown' || l.who === 'Voice on the phone' ? 'radio' : /^from under|muffled/.test(l.how) ? 'muffled' : 'clear';
const deliveryOf = (how) => DELIVERY.find(([re]) => re.test(how))?.[1] ?? [1, 1, 0];
const jobs = lines.map((l) => {
  // A clip is the same recording as before, heard from further away.
  const was = l.how === 'clip' ? lines.find((x) => x.how !== 'clip' && x.who.split(' ')[0] === l.who.split(' ')[0] && clean(x.says).includes(clean(l.says))) : null;
  return { id: l.id, who: was?.who ?? l.who, says: l.says, tone: l.how === 'clip' ? (was && toneOf(was) === 'radio' ? 'radio' : 'clip') : toneOf(l), how: deliveryOf(was?.how ?? l.how) };
}).concat(STORY_EVENTS.flatMap((e) => e.radio.map((c) => ({ id: c.clip, who: c.who, says: c.says, tone: 'radio', how: deliveryOf(c.how ?? '') }))));
// The model reads "T.B.C." well as letters, but trips over a few other spellings.
const spoken = (t) => t.replace(/T\.B\.C\.(?=[!?]|$)/g, 'T B C').replace(/T\.B\.C\.,?/g, 'T B C,').replace(/, um\.?/g, ', umm.').replace(/^Um\.?/g, 'Umm.').replace(/, T\./g, ', Tee.').replace(/^"|"$/g, '');

const old = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : {}, voiceOf = (j) => `${VOICES[j.who].join(' ')} ${j.tone} ${j.how.flat().join(' ')}`, file = (id) => join(OUT, `${id}.mp3`), notes = (k) => join(OUT, `part${k}.json`);
const stale = jobs.filter((j) => !(old[j.id]?.text === j.says && old[j.id].voice === voiceOf(j) && old[j.id].parts && existsSync(file(j.id))));
mkdirSync(OUT, { recursive: true });

/** Without the silence the model leaves at both ends. */
function trim(a) {
  const quiet = 0.012, pad = 480;
  let from = 0, to = a.length - 1;
  while (from < to && Math.abs(a[from]) < quiet) from++;
  while (to > from && Math.abs(a[to]) < quiet) to--;
  return a.slice(Math.max(0, from - pad), Math.min(a.length, to + pad * 3));
}

if (part !== undefined) {
  const { KokoroTTS } = await import(pathToFileURL(join(resolve(home), 'node_modules/kokoro-js/dist/kokoro.js')).href);
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }), made = {};
  for (const j of stale.filter((_, i) => i % PARTS === +part)) {
    const [voice, speed, pitch] = VOICES[j.who], ps = pieces(j.says, j.id), many = Array.isArray(j.how[0]), chunks = [], parts = [];
    let rate = 24000, t = 0;
    for (const [k, p] of ps.entries()) {
      const [ds, dp, gain] = many ? j.how[Math.min(j.how.length - 1, Math.round((k / Math.max(1, ps.length - 1)) * (j.how.length - 1)))] : j.how, high = pitch * dp;
      if (/[a-z0-9]/i.test(p.text)) {
        const r = await tts.generate(spoken(p.text), { voice, speed: (speed * ds) / high });
        rate = r.sampling_rate;
        // Played back faster or slower to change the pitch.
        const raw = trim(r.audio), n = Math.round(raw.length / high), out = new Float32Array(n);
        for (let i = 0; i < n; i++) { const x = i * high, q = Math.floor(x); out[i] = (raw[q] ?? 0) * (1 - x + q) + (raw[q + 1] ?? 0) * (x - q); }
        let sum = 0, count = 0;
        for (const v of out) if (Math.abs(v) > 0.02) { sum += v * v; count++; }
        const level = (0.13 / Math.sqrt(sum / Math.max(1, count))) * 10 ** (gain / 20);
        for (let i = 0; i < n; i++) out[i] *= level * Math.min(1, i / 200, (n - i) / 400);
        chunks.push(out);
        parts.push([+t.toFixed(3), +(t + n / rate).toFixed(3)]);
        t += n / rate;
      } else parts.push([+t.toFixed(3), +t.toFixed(3)]);
      if (p.rest) { chunks.push(new Float32Array(Math.round(p.rest * rate))); t += p.rest; }
    }
    const audio = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', '-', '-af', `${TONES[j.tone]},alimiter=limit=0.89:level=0,aresample=24000`, '-c:a', 'libmp3lame', '-b:a', '40k', file(j.id)], { input: audio });
    if (r.status) throw new Error(String(r.stderr));
    made[j.id] = { text: j.says, voice: voiceOf(j), seconds: 0, parts };
  }
  writeFileSync(notes(part), JSON.stringify(made));
  process.exit(0);
}
console.log(`${jobs.length} lines, ${stale.length} to record.`);
if (stale.length) {
  const codes = await Promise.all(Array.from({ length: Math.min(PARTS, stale.length) }, (_, k) => new Promise((done) => spawn(process.execPath, [process.argv[1], home, String(k)], { stdio: 'inherit' }).on('exit', done))));
  if (codes.some((c) => c)) throw new Error('A recording failed.');
}
const made = Object.assign({}, old, ...Array.from({ length: PARTS }, (_, k) => (existsSync(notes(k)) ? JSON.parse(readFileSync(notes(k), 'utf8')) : {})));
// Constant bit rate, so size gives length.
writeFileSync(LIST, `{\n${jobs.map((j) => ` ${JSON.stringify(j.id)}: ${JSON.stringify({ ...made[j.id], seconds: +(statSync(file(j.id)).size / 5000).toFixed(2) })}`).join(',\n')}\n}\n`);
const keep = new Set(jobs.map((j) => `${j.id}.mp3`));
for (const f of readdirSync(OUT)) if (!keep.has(f)) rmSync(join(OUT, f));
process.exit(0);
