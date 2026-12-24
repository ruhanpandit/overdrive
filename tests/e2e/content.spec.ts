import { expect, test } from '@playwright/test';
import { advance, driveLaps, giveTrack, info, me, onScreen, open, shot, state, watch } from './helpers';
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
  test(`with ${how} models every track still races on fallbacks`, async ({ page }) => {
    const problems = watch(page, [/Failed to load resource.*404/]);
    await page.route('**/assets/models/**', (r) => r.fulfill(reply));
    for (const track of TRACKS) {
      await open(page, `track=${track.id}&car=goliath&autostart=1&quality=high`);
      await giveTrack(page, track.id);
      await driveLaps(page, 3, 'keyboard');
      const s = await state(page);
      expect(s.missing.length).toBeGreaterThan(5);
      expect(s.race!.cars.every((c) => !c.original)).toBe(true);
      expect(s.race!.phase).toBe('finished');
      await shot(page, `fallback-${track.id}-${how}`);
    }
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

test('ten track changes leak no GPU memory or audio sources', async ({ page }) => {
  const problems = watch(page), seen: Record<string, { geometries: number; textures: number; sources: number }[]> = {};
  await open(page);
  await page.keyboard.press('Enter');
  await onScreen(page, 'tracks');
  for (let i = 0; i < 12; i++) {
    const track = TRACKS[i % 3]!.id;
    await page.locator(`[data-nav="${track}"]`).click();
    await onScreen(page, 'cars');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await state(page)).stage).toBe('race');
    await advance(page, 5);
    await expect.poll(async () => (await info(page)).audio.song).toBe(TRACKS[i % 3]!.theme);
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

test('a lost graphics context offers a reload instead of a frozen screen', async ({ page }) => {
  await open(page, 'autostart=1');
  await page.evaluate(() => document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await onScreen(page, 'message');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__overdrive?.getState().stage === 'menu' || window.__overdrive?.getState().stage === 'race');
});
