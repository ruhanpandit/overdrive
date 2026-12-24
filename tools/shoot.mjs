// Development helper: node tools/shoot.mjs <outDir> <name> <query> <js> [<name> <query> <js> ...]
// Opens the dev server, runs the snippet (`o` is the test hook) and saves a screenshot. Logs console output.
import { chromium } from '@playwright/test';
const [out, ...rest] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
for (let i = 0; i < rest.length; i += 3) {
  const [name, query, js] = rest.slice(i, i + 3), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) console.log(name, m.type(), m.text().slice(0, 600)); });
  p.on('pageerror', (e) => console.log(name, 'PAGEERROR', e.stack?.slice(0, 600)));
  await p.goto(`${process.env.URL ?? 'http://localhost:5199'}/?test=1&seed=3&${query}`);
  await p.waitForFunction(() => window.__overdrive && window.__overdrive.getState().stage !== 'boot', null, { timeout: 60000 }).catch((e) => console.log(name, e.message));
  try {
    const r = await p.evaluate(`(async()=>{const o=window.__overdrive;const wait=(ms)=>new Promise(r=>setTimeout(r,ms));${js};})()`);
    if (r !== undefined) console.log(name, JSON.stringify(r));
  } catch (e) { console.log(name, e.message); }
  await p.screenshot({ path: `${out}/${name}.png` });
  await p.close();
}
await b.close();
