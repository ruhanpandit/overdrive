// Cuts the emblem and the OVERDRIVE wordmark out of the team's own renders. Nothing is redrawn.
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import sharp from 'sharp';

const LOGO = 'assets-raw/Overdrive/Overdrive Logo/';
const OUT = 'public/assets/img/';
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function convertImages() {
  if (!existsSync(LOGO)) { console.log('images: source folder missing, keeping committed copies'); return; }
  await mkdir(OUT, { recursive: true });

  // Emblem: flat colour on black, so brightness is coverage.
  const box = { left: 822, top: 158, width: 240, height: 696 };
  const e = await sharp(LOGO + 'Overdrive Loading screen Logo.png').extract(box).removeAlpha().raw().toBuffer();
  const em = Buffer.alloc(box.width * box.height * 4);
  for (let i = 0; i < box.width * box.height; i++) {
    const p = [e[i * 3], e[i * 3 + 1], e[i * 3 + 2]], m = Math.max(...p), a = i / box.width > 688 ? 0 : smooth(40, 200, m);
    for (let c = 0; c < 3; c++) em[i * 4 + c] = m ? Math.min(255, (p[c] / m) * 246) : 0;
    em[i * 4 + 3] = a * 255;
  }
  const raw = { raw: { width: box.width, height: box.height, channels: 4 } };
  await sharp(em, raw).webp({ quality: 92 }).toFile(OUT + 'emblem.webp');
  await sharp(em, raw).resize(64, 64, { fit: 'contain', background: { r: 7, g: 6, b: 13, alpha: 1 } }).png().toFile(OUT + 'icon.png');

  // Wordmark: level it, keep the near-white tube, and rebuild the cyan halo from that mask.
  const flat = await sharp(LOGO + 'PROJECT_OVERDRIVE.png').removeAlpha().rotate(26.75, { background: '#000' }).toBuffer({ resolveWithObject: true });
  const w = 1400, h = 224, left = 352, top = Math.round(flat.info.height / 2) - 252;
  const px = await sharp(flat.data).extract({ left, top, width: w, height: h }).removeAlpha().raw().toBuffer();
  const mask = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = 255 * smooth(205, 240, px[i * 3]) * smooth(225, 250, px[i * 3 + 1]);
  // Drop stray flecks: anything not connected to a sizeable blob.
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || mask[s] < 20) continue;
    const blob = [s];
    seen[s] = 1;
    for (let q = 0; q < blob.length; q++) for (const n of [blob[q] - 1, blob[q] + 1, blob[q] - w, blob[q] + w]) {
      if (n >= 0 && n < w * h && !seen[n] && mask[n] >= 20) { seen[n] = 1; blob.push(n); }
    }
    if (blob.length < 700) for (const q of blob) mask[q] = 0;
  }
  const one = { raw: { width: w, height: h, channels: 1 } };
  const near = await sharp(mask, one).blur(5).extractChannel(0).raw().toBuffer(), wide = await sharp(mask, one).blur(16).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const m = mask[i] / 255, glow = Math.min(1, near[i] / 255 * 0.85 + wide[i] / 255 * 0.7), a = m + glow * (1 - m);
    const core = a ? m / a : 0;
    out.set([25 + 220 * core, 225 + 30 * core, 240 + 15 * core, a * 255], i * 4);
  }
  await sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 90 }).toFile(OUT + 'wordmark.webp');
  console.log('images: emblem, icon, wordmark');
}

if (process.argv[1]?.endsWith('images.mjs')) await convertImages();
