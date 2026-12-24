// `npm run assets`: Blender export, then clean-up, Meshopt compression and the manifest.
// Usage: npm run assets [-- --skip-blender]
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, join, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { convertImages } from './images.mjs';

const RAW = path.resolve('assets-raw'), TMP = path.resolve('.assets-tmp'), OUT = path.resolve('public/assets');
const MATERIALS = new Set(['body', 'panel', 'glass', 'trim', 'tyre', 'rim', 'neonCyan', 'neonMagenta', 'headlight', 'taillight', 'wall', 'windowPink', 'windowBlue', 'amber', 'white', 'orange']);
const CAR_LIMITS = { triangles: 40_000, bytes: 1.5e6 };

async function findBlender() {
  if (process.env.BLENDER && existsSync(process.env.BLENDER)) return process.env.BLENDER;
  const root = 'C:/Program Files/Blender Foundation';
  if (existsSync(root)) for (const d of (await readdir(root)).sort().reverse()) {
    const exe = path.join(root, d, 'blender.exe');
    if (existsSync(exe)) return exe;
  }
  return ['/Applications/Blender.app/Contents/MacOS/Blender', '/usr/bin/blender', '/snap/bin/blender'].find(existsSync);
}

if (!existsSync(RAW)) {
  console.log('assets: no assets-raw/ here. The converted files in public/assets are committed, so there is nothing to do.');
  process.exit(0);
}
if (!process.argv.includes('--skip-blender')) {
  const blender = await findBlender();
  if (!blender) { console.error('assets: Blender not found. Set BLENDER to its path.'); process.exit(1); }
  await rm(TMP, { recursive: true, force: true });
  // Auto-run scripts stay off: the source files are untrusted.
  const r = spawnSync(blender, ['-b', '--factory-startup', '--disable-autoexec', '-P', 'tools/convert_assets.py', '--', RAW, TMP], { encoding: 'utf8', maxBuffer: 1 << 28 });
  console.log(r.stdout.split('\n').filter((l) => /^EXPORTED|Error/.test(l)).join('\n'));
  if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
await rm(path.join(OUT, 'models'), { recursive: true, force: true });
await mkdir(path.join(OUT, 'models'), { recursive: true });

const manifest = { cars: {}, buildings: [], props: {}, bytes: {} };
const report = JSON.parse(await readFile(path.join(TMP, 'report.json'), 'utf8'));
let failed = 0;
for (const file of (await readdir(TMP)).filter((f) => f.endsWith('.glb')).sort()) {
  const doc = await io.read(path.join(TMP, file)), id = file.replace('.glb', ''), [kind, name] = id.split(/_(.*)/);
  for (const m of doc.getRoot().listMaterials()) {
    // Blender appends .001 to repeated names.
    m.setName(m.getName().replace(/\.\d+$/, ''));
    if (!MATERIALS.has(m.getName())) { console.error(`${file}: unknown material ${m.getName()}`); failed++; }
  }
  doc.setLogger(new Logger(Logger.Verbosity.WARN));
  await doc.transform(weld(), dedup({ keepUniqueNames: true }), join({ keepNamed: true }), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  const rel = `models/${name}.glb`, dest = path.join(OUT, rel);
  await io.write(dest, doc);
  const bytes = (await stat(dest)).size;
  manifest.bytes[rel] = bytes;
  if (kind === 'car') {
    manifest.cars[name] = rel;
    if (report[id].triangles > CAR_LIMITS.triangles || bytes > CAR_LIMITS.bytes) { console.error(`${file}: over budget`); failed++; }
  } else if (kind === 'city') manifest.buildings.push(rel);
  else manifest.props[name] = rel;
  console.log(rel.padEnd(26), String(report[id].triangles).padStart(6), 'tris', (bytes / 1024).toFixed(0).padStart(5), 'KB');
}
await convertImages();
await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
await writeFile('tools/reports/converted.json', JSON.stringify(report, null, 1) + '\n');
const errors = Object.entries(report).filter(([, v]) => v.error);
errors.forEach(([k, v]) => console.error(`${k} was not converted and will use its fallback: ${v.error}`));
if (failed) process.exit(1);
