import { CanvasTexture, SRGBColorSpace } from 'three';

/** What the control room's screens and the studio's big screen can show. Drawn here, in the same blocks as everything else. */
export type Picture = 'mixed' | 'dark' | 'vega' | 'advert' | 'duel' | 'loop' | 'twelve' | 'race' | 'hug' | 'sable' | 'juno' | 'parked' | 'odds' | 'halo' | 'closing' | 'bay';
type G = CanvasRenderingContext2D;
const W = 256, H = 144;

function face(g: G, x: number, y: number, s: number, skin: string, hair: string, coat: string, o: { smile?: number; sad?: boolean; turn?: number; crest?: boolean; tail?: boolean } = {}): void {
  const r = (c: string, a: number, b: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x + a * s, y + b * s, w * s, h * s); }, t = (o.turn ?? 0) * 3;
  r(coat, -17, 14, 34, 40); r(skin, -4, 8, 8, 8); r(skin, -10, -12, 20, 24); r(hair, -11, -18, 22, 8);
  if (o.crest) { r(skin, -10, -14, 20, 5); r(hair, -3, -26, 6, 14); }
  if (o.tail) r(hair, 9, -10, 6, 20);
  r('#15131c', -6 + t, -4, 3, o.sad ? 1.5 : 3); r('#15131c', 3 + t, -4, 3, o.sad ? 1.5 : 3); r(hair, -7 + t, -8, 5, 1.6); r(hair, 2 + t, -8, 5, 1.6);
  if (o.smile) { r('#f5f2ea', -5 + t, 4, 10, 2.4); r('#6a2c2e', -5 + t, 6, 10, 1); r('#6a2c2e', -6 + t, 3, 1.6, 1.6); r('#6a2c2e', 4.6 + t, 3, 1.6, 1.6); } else r('#6a2c2e', -3 + t, 5, 6, 1.4);
}
const car = (g: G, x: number, y: number, s: number, c: string) => { g.fillStyle = c; g.fillRect(x - 13 * s, y - 6 * s, 26 * s, 7 * s); g.fillRect(x - 7 * s, y - 11 * s, 14 * s, 6 * s); g.fillStyle = '#15131c'; g.fillRect(x - 11 * s, y, 5 * s, 4 * s); g.fillRect(x + 6 * s, y, 5 * s, 4 * s); g.fillStyle = '#fff2c8'; g.fillRect(x - 13 * s, y - 4 * s, 4 * s, 2 * s); g.fillRect(x + 9 * s, y - 4 * s, 4 * s, 2 * s); };
const road = (g: G, c: string, t: number) => { g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = '#1a1726'; g.beginPath(); g.moveTo(0, H); g.lineTo(W * 0.42, H * 0.4); g.lineTo(W * 0.58, H * 0.4); g.lineTo(W, H); g.fill(); g.fillStyle = '#ff40e0'; for (let i = 0; i < 5; i++) { const q = ((i + t * 1.4) % 5) / 5, y = H * (0.4 + 0.6 * q * q); g.fillRect(W * (0.42 - 0.42 * q * q) - 4, y, 4 + 8 * q, 2 + 5 * q); g.fillRect(W * (0.58 + 0.42 * q * q), y, 4 + 8 * q, 2 + 5 * q); } };
const words = (g: G, t: string, x: number, y: number, size: number, c: string) => { g.fillStyle = c; g.font = `italic 700 ${size}px 'Jost Variable', sans-serif`; g.textAlign = 'center'; g.fillText(t, x, y); };

function draw(g: G, what: Picture, t: number, k: number, i: number): void {
  g.fillStyle = '#0a0a14';
  g.fillRect(0, 0, W, H);
  if (what === 'dark') return;
  if (what === 'mixed') return draw(g, (['race', 'halo', 'race', 'juno', 'odds', 'race', 'loop', 'advert', 'race', 'bay', 'race', 'odds', 'juno', 'race', 'halo', 'race'] as Picture[])[i]!, t + i * 1.3, 0, i);
  if (what === 'twelve') return draw(g, [5, 8, 11, 14].includes(i) ? 'loop' : i === 6 ? 'race' : 'mixed', t, 0, i);
  if (what === 'vega') { g.fillStyle = '#17202a'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd98a'; g.fillRect(20, 20, 50, 30); const s = 1.4 + k * 1.9; face(g, W / 2, 62 + k * 14, s, '#c98f6a', '#241a2a', '#2c2838', { tail: true, turn: Math.sin(t * 0.6) * 0.4 }); }
  else if (what === 'advert') { g.fillStyle = '#4a1ab0'; g.fillRect(0, 0, W, H); g.fillStyle = '#f000f0'; g.fillRect(0, H - 34, W, 34); face(g, 78, 62, 2.4, '#7d4e36', '#8d5cff', '#5a1fd0', { smile: 1, crest: true }); words(g, 'ONYX', 186, 58, 40, '#ffffff'); words(g, 'DRIVES', 186, 86, 22, '#ffc766'); words(g, 'LONGSHOT', 128, H - 9, 24, '#ffffff'); }
  else if (what === 'duel') { road(g, '#2a1850', t); car(g, 104 + Math.sin(t * 2) * 3, 112, 3, '#e8e4f0'); car(g, 162 + Math.sin(t * 2.3) * 3, 112, 3, '#6a2ae0'); }
  else if (what === 'loop') { const q = (t % 4) / 4; road(g, '#3a1c10', q * 4); car(g, 90 + q * 40, 96 + q * 20, 1.6 + q, '#e8e4f0'); car(g, 168 - q * 14, 92 + q * 14, 1.6 + q, '#b01030'); g.fillStyle = '#ffffff'; g.fillRect(8, 8, 40 * q, 4); }
  else if (what === 'race') { road(g, ['#241850', '#401828', '#0f3a48', '#3a2a14'][i % 4]!, t); car(g, 128 + Math.sin(t * 0.9 + i) * 40, 104, 1.8, ['#b01030', '#0d9ec0', '#e0861a', '#e8e4f0'][i % 4]!); }
  else if (what === 'hug') { g.fillStyle = '#2a1636'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffb43c'; g.fillRect(18, 0, 6, H); g.fillRect(W - 24, 0, 6, H); const s = 1.9 + k * 1.2; g.save(); g.translate(W / 2, 66 + k * 10); g.rotate(0.12); face(g, -13 * s, 0, s, '#b07a58', '#d9d6e4', '#565069', { sad: true, turn: 0.6 }); g.rotate(-0.26); face(g, 11 * s, 3 * s, s, '#9a6242', '#f2eee4', '#c8102e', { sad: true, turn: -0.6 }); g.restore(); }
  else if (what === 'sable') { g.fillStyle = '#2a1636'; g.fillRect(0, 0, W, H); face(g, W / 2, 62, 2.6, '#b07a58', '#d9d6e4', '#565069'); }
  else if (what === 'juno') { g.fillStyle = '#4a1c6a'; g.fillRect(0, 0, W, H); g.fillStyle = '#c8102e'; g.fillRect(40, 116, 176, 28); face(g, W / 2 + Math.sin(t) * 4, 60, 2.3, '#9a6242', '#f2eee4', '#c8102e', { smile: k > 0.5 ? 0 : 1 }); }
  else if (what === 'parked') { g.fillStyle = '#7a2c18'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffb060'; g.beginPath(); g.arc(196, 52, 20, 0, 7); g.fill(); g.fillStyle = '#2a1a1c'; g.fillRect(0, 92, W, 52); car(g, 82, 114, 2.3, '#e8e4f0'); car(g, 176, 114, 2.3, '#0d9ec0'); for (const x of [30, 126, 138]) { const m = x + Math.sin(t * 0.7 + x) * 9; g.fillStyle = '#ffb43c'; g.fillRect(m, 88, 7, 18); g.fillStyle = '#d9a585'; g.fillRect(m + 1, 81, 5, 6); } words(g, 'DESERT RUN   LIVE', 128, 20, 16, '#ffffff'); }
  else if (what === 'odds') { g.fillStyle = '#0c2a20'; g.fillRect(0, 0, W, H); words(g, 'LONGSHOT', 128, 34, 24, '#59ff9c'); ['ONYX   2/1', 'PRISM  6/1', 'T.B.C.  ?'].forEach((x, q) => words(g, x, 128, 66 + q * 26, 20, q === 2 ? '#ffc766' : '#ffffff')); }
  else if (what === 'halo') { road(g, '#2a1c3a', 0); face(g, W / 2, 70, 2, '#d07a12', '#d07a12', '#d07a12'); g.fillStyle = '#d07a12'; g.fillRect(W / 2 - 22, 40, 44, 50); g.fillStyle = '#f000f0'; g.fillRect(W / 2 - 18, 58, 36, 12); }
  else if (what === 'bay') { g.fillStyle = '#3a2c14'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd98a'; g.fillRect(100, 12, 56, 10); car(g, 128, 104, 3.2, '#e8e4f0'); }
  else if (what === 'closing') { g.fillStyle = '#0c2a20'; g.fillRect(0, 0, W, H); words(g, 'LONGSHOT', 128, 32, 24, '#59ff9c'); words(g, 'NEXT SEASON', 128, 68, 24, '#ffffff'); words(g, `T.B.C.   1 to ${k < 0.34 ? 2 : k < 0.67 ? 4 : 7}`, 128, 112, 32, '#ffc766'); }
}

/** Sixteen small pictures on one texture. A wall of screens uses them all, or the same one sixteen times. */
export class Pictures {
  private readonly canvas = document.createElement('canvas');
  readonly texture: CanvasTexture;
  show: Picture = 'mixed';
  /** A different picture on one screen, or none. */
  odd: Picture | null = null;
  k = 0;
  private last = -1;
  private was = '';
  constructor(readonly tiles = 4) {
    this.canvas.width = W * tiles;
    this.canvas.height = H * tiles;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
  }
  update(t: number): void {
    // Ten pictures a second is plenty for a television.
    const step = Math.floor(t * 10), key = `${this.show} ${this.odd} ${this.k.toFixed(2)}`;
    if (step === this.last && key === this.was || this.was === key && ['dark', 'advert'].includes(this.show)) return;
    this.last = step; this.was = key;
    const g = this.canvas.getContext('2d')!, n = this.tiles;
    for (let i = 0; i < n * n; i++) {
      g.save();
      g.beginPath();
      g.rect((i % n) * W, Math.floor(i / n) * H, W, H);
      g.clip();
      g.translate((i % n) * W, Math.floor(i / n) * H);
      draw(g, i === n * n - 1 && this.odd ? this.odd : this.show, t, this.k, i);
      g.restore();
    }
    this.texture.needsUpdate = true;
  }
}
