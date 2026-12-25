import { CanvasTexture, Color, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from 'three';

/** Lettering on a wall. Drawn here, so there is no image to load. */
export function sign(text: string, w: number, h: number, color: string, back: string | null, glow: number, hand = false): Mesh {
  const c = document.createElement('canvas'), k = 512 / w;
  c.width = 512;
  c.height = Math.round(h * k);
  const g = c.getContext('2d')!;
  if (back) { g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); }
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = c.height * 0.8;
  do { g.font = hand ? `600 ${size}px 'Jost Variable', sans-serif` : `italic 700 ${size}px 'Jost Variable', sans-serif`; size *= 0.94; } while (g.measureText(text).width > c.width * 0.92);
  g.fillText(text, c.width / 2, c.height * 0.54);
  const map: Texture = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: !back, color: new Color(glow, glow, glow), fog: false }));
}
