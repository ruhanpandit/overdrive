// Reads overdrive-story-transcript.txt, the script of story mode, into src/data/script.json: every line, caption, briefing and radio call, word for word.
//   npm run script        after editing the transcript. Then run tools/voices.mjs for new recordings.
// Only what is said and shown is read, pause tags included. How each shot is filmed lives in src/data/film/.
import { readFileSync, writeFileSync } from 'node:fs';

export const SOURCE = 'overdrive-story-transcript.txt';

export function parse(source) {
  const lines = source.replace(/\r/g, '').split('\n'), out = { episodes: [], scenes: {}, events: {}, missed: {} };
  let i = lines.findIndex((l) => /^\d+\. EPISODE 1:/.test(l)), ep = 0, scene = null, shot = null, event = null, part = null, kind = null;
  const spaces = (l) => l.length - l.trimStart().length;
  /** Joins a wrapped passage: this line and those after it indented at least as deep. */
  const wrapped = (first, deep) => { let t = first; while (lines[i + 1]?.trim() && spaces(lines[i + 1]) >= deep) t += ` ${lines[++i].trim()}`; return t; };
  const who = (s) => s[0] + s.slice(1).toLowerCase();
  const speech = (t) => { const m = /^([A-Z][A-Z ]*?)(?: \(([^)]*)\))?: "(.*)"$/.exec(t); if (!m) throw new Error(`Line ${i + 1}: cannot read ${t}`); return { who: who(m[1]), ...(m[2] ? { how: m[2] } : {}), says: m[3] }; };
  for (; i < lines.length; i++) {
    const l = lines[i], t = l.trim();
    let m;
    if ((m = /^\d+\. EPISODE (\d+): (.+)$/.exec(l))) { ep = +m[1]; out.episodes.push({ name: m[2], about: '' }); scene = shot = event = null; }
    else if (/^\d+\. LINES WHEN/.test(l)) { kind = 'start'; scene = shot = event = null; }
    else if (/^\d+\. THINGS PLANTED/.test(l)) break;
    else if (kind) {
      if ((m = /^(RACE|HOT LAP|KNOCKOUT|DUEL)$/.exec(l))) out.missed[(kind = m[1].toLowerCase().replace(' ', ''))] = [];
      else if (/^ {2}[A-Z]+.*: "/.test(l)) { let s = t; while (!s.endsWith('"')) s += ` ${lines[++i].trim()}`; out.missed[kind].push(speech(s)); }
    } else if (l.startsWith('On the season screen: ')) out.episodes[ep - 1].about = wrapped(t, 0).replace(/^On the season screen: "|"$/g, '');
    else if (/^EPISODE \d OPENING$/.test(l)) { scene = out.scenes[`ep${ep}-open`] = []; event = null; }
    else if (/^EPISODE \d CLOSING SCENE$/.test(l)) { scene = out.scenes[`ep${ep}-end`] = []; event = null; }
    else if ((m = /^SCENE BEFORE EVENT (\d-\d): /.exec(l))) { scene = out.scenes[`ep${m[1]}`] = []; event = null; }
    else if ((m = /^ {2}>> EVENT (\d-\d): /.exec(l))) { event = out.events[m[1]] = { brief: [], radio: [], won: [], odds: '' }; shot = null; }
    else if (event) {
      if (t === 'Briefing:') part = 'brief';
      else if (t.startsWith('On the radio')) part = 'radio';
      else if (t.startsWith('Results')) part = 'won';
      else if (t.startsWith('The odds:')) event.odds = wrapped(t, 15).replace(/^The odds:\s*/, '');
      else if (/^ {6}[A-Z]/.test(l)) event[part].push(speech(wrapped(t, 8)));
    } else if (/^ {2}SHOT \d+/.test(l)) scene.push((shot = { beats: [] }));
    else if (shot) {
      if ((m = /^ {4}On screen: (.*)$/.exec(l))) {
        const s = wrapped(m[1], 15), big = /Large words: "([^"]*?)\.?"/.exec(s), title = /Title card: "([^"]*)"/.exec(s), plate = /Name plate[^:]*: "([^":]*)(?:: ([^"]*))?"/.exec(s);
        if (big) shot.big = big[1];
        if (title) shot.title = title[1];
        if (plate) shot.plate = [plate[1], plate[2] ?? ''];
      } else if (/^ {8}\[/.test(l)) shot.beats.push({ note: wrapped(t, 8).slice(1, -1) });
      else if ((m = /^ {8}([A-Z][A-Z ]*?)(?: \(([^)]*)\))?: +\[[\d:]+\]$/.exec(l))) { i++; shot.beats.push({ who: who(m[1]), ...(m[2] ? { how: m[2] } : {}), says: wrapped(lines[i].trim(), 10) }); }
    }
  }
  return out;
}

if (process.argv[1]?.endsWith('script.mjs')) {
  const s = parse(readFileSync(SOURCE, 'utf8')), shots = Object.values(s.scenes).flat();
  writeFileSync('src/data/script.json', `${JSON.stringify(s, null, 1)}\n`);
  console.log(`${Object.keys(s.scenes).length} scenes, ${shots.length} shots, ${shots.flatMap((x) => x.beats).filter((b) => b.says).length} lines, ${Object.keys(s.events).length} events, ${Object.values(s.events).flatMap((e) => e.radio).length} radio calls.`);
}
