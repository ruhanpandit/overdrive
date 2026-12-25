import { expect, test, type Page } from '@playwright/test';
import { advance, driveLaps, giveTrack, info, onScreen, open, shot, state, watch } from './helpers';
import { CARS } from '../../src/data/cars';
import { TRACKS } from '../../src/data/tracks';

for (const track of TRACKS) test(`${track.name}: every car loads its original model and races a lap`, async ({ page }) => {
  const problems = watch(page);
  for (const car of CARS) {
    await open(page, `track=${track.id}&car=${car.id}&autostart=1&quality=high`);
    await giveTrack(page, track.id);
    await driveLaps(page, 1, 'keyboard', 110);
    const s = await state(page), c = s.race!.cars[0]!;
    expect(s.missing).toEqual([]);
    expect(s.race!.track).toBe(track.id);
    expect([c.car, c.original, c.laps >= 1, c.resets]).toEqual([car.id, true, true, 0]);
    await shot(page, `race-${track.id}-${car.id}`);
    const i = await info(page);
    expect(i.calls, 'draw calls').toBeLessThanOrEqual(250);
    expect(i.triangles, 'triangles').toBeLessThanOrEqual(900_000);
  }
  expect(problems).toEqual([]);
});

for (const [how, reply] of [['missing', { status: 404, body: '' }], ['broken', { status: 200, body: 'not a model' }]] as const) {
  for (const track of TRACKS) test(`with ${how} models ${track.name} still races on fallbacks`, async ({ page }) => {
    const problems = watch(page, [/Failed to load resource.*404/]);
    await page.route('**/assets/models/**', (r) => r.fulfill(reply));
    await open(page, `track=${track.id}&car=goliath&autostart=1&quality=high`);
    await giveTrack(page, track.id);
    await driveLaps(page, 3, 'keyboard');
    const s = await state(page);
    expect(s.missing.length).toBeGreaterThan(5);
    expect(s.race!.cars.every((c) => !c.original)).toBe(true);
    expect(s.race!.phase).toBe('finished');
    await shot(page, `fallback-${track.id}-${how}`);
    expect(problems).toEqual([]);
  });
}

test('drift, boost and wall hits show their effects', async ({ page }) => {
  await open(page, 'track=overdrive-oval&car=zenra&autostart=1&quality=high');
  await page.evaluate(() => { const o = window.__overdrive; o.setInput(null); o.advance(3.2); o.setInput({ throttle: 1 }); o.advance(2.5); });
  const calm = (await state(page)).fx;
  expect([calm.smoke, calm.skid, calm.sparks]).toEqual([0, 0, 0]);
  await page.evaluate(() => { const o = window.__overdrive; o.setInput({ throttle: 1, steer: 1, drift: true }); o.advance(0.6); });
  const drift = (await state(page)).fx;
  expect(drift.smoke).toBeGreaterThan(20);
  expect(drift.skid).toBeGreaterThan(20);
  await shot(page, 'fx-drift');
  // The same straight-line second from the same state, without and then with boost.
  const straight = (boost: boolean) => page.evaluate((b) => {
    const o = window.__overdrive;
    o.setInput({ throttle: 1 });
    o.setCar({ x: 0, z: 0, yaw: 0, yawRate: 0, vf: 70, vr: 0, boost: 1, i: 125 });
    o.advance(0.5);
    o.setInput({ throttle: 1, boost: b });
    o.advance(1);
    return o.getState();
  }, boost);
  await straight(false);
  const boosted = await straight(true), boost = boosted.fx;
  expect(boosted.race!.cars[0]!.boosting).toBe(true);
  // SPEC: 65 degrees at rest to 82 at speed.
  expect(boost.fov).toBeGreaterThan(78);
  expect(boost.fov).toBeLessThanOrEqual(82);
  expect(boost.streaks).toBeGreaterThan(0.3);
  await shot(page, 'fx-boost');
  const sparks = await page.evaluate(() => { const o = window.__overdrive; o.setInput({ throttle: 1, steer: 0.4 }); let most = 0; for (let i = 0; i < 240 && most < 5; i++) { o.advance(1 / 60); most = Math.max(most, o.getState().fx.sparks); } return most; });
  expect(sparks).toBeGreaterThanOrEqual(5);
  await shot(page, 'fx-wall');
});

for (const set of [0, 3, 6]) test(`twelve track changes leak no GPU memory or audio sources (tracks ${set + 1} to ${set + 3})`, async ({ page }) => {
  const problems = watch(page), seen: Record<string, { geometries: number; textures: number; sources: number }[]> = {};
  await open(page);
  await page.keyboard.press('Enter');
  await onScreen(page, 'tracks');
  for (let i = 0; i < 12; i++) {
    const track = TRACKS[set + (i % 3)]!.id;
    await page.locator(`[data-nav="${track}"]`).click();
    await onScreen(page, 'cars');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await state(page)).stage).toBe('race');
    await advance(page, 5);
    await expect.poll(async () => (await info(page)).audio.song).toBe(TRACKS[set + (i % 3)]!.theme);
    await page.evaluate(() => window.__overdrive.renderOnce());
    const n = await info(page);
    expect(n.audio.state).toBe('running');
    await page.keyboard.press('Escape');
    await onScreen(page, 'pause');
    await page.locator('[data-nav="quit"]').click();
    await onScreen(page, 'start');
    // Let one-shot sounds ring out, then everything left should be the menu's own.
    await page.waitForTimeout(1500);
    (seen[track] ??= []).push({ geometries: n.geometries, textures: n.textures, sources: (await info(page)).audio.sources });
    await page.keyboard.press('Enter');
    await onScreen(page, 'tracks');
  }
  console.log(JSON.stringify(seen));
  // The first visit warms shared caches. After that the counts must not climb.
  for (const v of Object.values(seen)) expect(v.at(-1)).toEqual(v[1]);
  expect(problems).toEqual([]);
});

const lose = (page: Page, back: number | null) => page.evaluate((ms) => {
  const g = document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
  g.loseContext();
  if (ms !== null) setTimeout(() => g.restoreContext(), ms);
}, back);

test('losing the graphics mid-race keeps the race, whatever is pressed', async ({ page }) => {
  const problems = watch(page, [/THREE.WebGLRenderer: Context (Lost|Restored)/]);
  let loads = 0;
  await open(page, 'autostart=1&bot=1&track=desert-run');
  page.on('load', () => loads++);
  await advance(page, 12);
  const before = (await state(page)).race!;
  await lose(page, 700);
  // Keep tapping through the loss, the recovery and the first half second of the pause screen.
  await page.evaluate(async () => {
    const o = window.__overdrive;
    let since = 0;
    for (let i = 0; !since || performance.now() - since < 500; i++) {
      const code = i % 2 ? 'Enter' : 'Space';
      window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      await new Promise((r) => setTimeout(r, 50));
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
      if (!since && o.getState().screen === 'pause') since = performance.now();
    }
  });
  await onScreen(page, 'pause');
  await page.waitForTimeout(400);
  expect(loads).toBe(0);
  const after = (await state(page)).race!;
  expect([after.time, after.cars[0]!.progress]).toEqual([before.time, before.cars[0]!.progress]);
  await page.locator('[data-nav=resume]').click();
  await advance(page, 3);
  expect((await state(page)).race!.time).toBeCloseTo(before.time + 3, 1);
  await shot(page, 'graphics-restored');
  // Again from a menu: back to the same screen.
  await page.keyboard.press('Escape');
  await onScreen(page, 'pause');
  await page.locator('[data-nav=quit]').click();
  await onScreen(page, 'start');
  await lose(page, 300);
  await page.waitForTimeout(500);
  await onScreen(page, 'start');
  await page.locator('[data-nav=play]').click();
  await page.locator('[data-nav=neon-city]').click();
  await onScreen(page, 'cars');
  await lose(page, 300);
  await page.waitForTimeout(500);
  await onScreen(page, 'cars');
  // This test owns the clock, so ask for the frame.
  await page.evaluate(() => { window.__overdrive.advance(0.1); window.__overdrive.renderOnce(); });
  await shot(page, 'graphics-restored-cars');
  expect(loads).toBe(0);
  expect(problems).toEqual([]);
});

test('graphics that never come back offer a reload that a stray tap cannot press', async ({ page }) => {
  await open(page, 'autostart=1');
  let loads = 0;
  page.on('load', () => loads++);
  await lose(page, null);
  // Tap drift in the very frame the button appears.
  await page.evaluate(async () => {
    while (window.__overdrive.getState().screen !== 'message') await new Promise((r) => requestAnimationFrame(r));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
  });
  await page.waitForTimeout(1200);
  expect(loads).toBe(0);
  await page.keyboard.press('Enter');
  await expect.poll(() => loads).toBe(1);
});
