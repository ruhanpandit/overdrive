// node tools/perf.mjs [width height [track,track]]: full frame cost (sim, effects, HUD and GPU) on High over 15 s of racing, against the production build.
import { chromium } from '@playwright/test';
import { preview } from 'vite';
const [w = 1920, h = 1080] = process.argv.slice(2).map(Number);
const server = await preview({ preview: { port: 4399, strictPort: true }, logLevel: 'silent' });
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
for (const track of (process.argv[4] ?? 'neon-city,desert-run,overdrive-oval,harbor-nine,reactor-loop,glasshouse,skybridge,polar-array,orbital-ring').split(',')) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`http://localhost:4399/?test=1&seed=3&quality=high&autostart=1&track=${track}`);
  await p.waitForFunction(() => window.__overdrive?.getState().stage === 'race');
  const r = await p.evaluate(async () => {
    const gl = document.querySelector('canvas').getContext('webgl2'), e = gl.getExtension('WEBGL_debug_renderer_info');
    const o = window.__overdrive, px = new Uint8Array(4), all = [], sim = [];
    let calls = 0, tris = 0;
    o.setInput({ throttle: 0.55 });
    o.advance(3);
    for (let f = 0; f < 960; f++) {
      const a = performance.now();
      o.advance(1 / 60);
      const s = performance.now();
      o.renderOnce();
      // Reading a pixel waits for the GPU, so this covers the whole frame.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (f >= 60) { all.push(performance.now() - a); sim.push(s - a); }
      const i = o.info();
      calls = Math.max(calls, i.calls);
      tris = Math.max(tris, i.triangles);
      if (f % 30 === 0) await new Promise((r) => setTimeout(r));
    }
    const at = (t, q) => +t.sort((x, y) => x - y)[Math.floor(t.length * q)].toFixed(2);
    return { gpu: gl.getParameter(e.UNMASKED_RENDERER_WEBGL).slice(0, 48), median: at(all, 0.5), p95: at(all, 0.95), p99: at(all, 0.99), updateMs: at(sim, 0.5), calls, tris };
  });
  console.log(track, JSON.stringify(r));
  await p.close();
}
await b.close();
await server.close();
