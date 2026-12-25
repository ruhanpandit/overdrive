import { expect, test, type Page } from '@playwright/test';
import { advance, installPad, me, onScreen, open, press, shot, state, watch } from './helpers';

const count = (page: Page) => page.locator('#hud .count');

for (const reducedMotion of ['reduce', 'no-preference'] as const) test(`GO clears and does not return after a pause (motion: ${reducedMotion})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion });
  await open(page, 'autostart=1');
  await advance(page, 3.2);
  await expect(count(page)).toHaveText('GO');
  await advance(page, 1.2);
  await expect(count(page)).toHaveText('');
  await page.keyboard.press('Escape');
  await onScreen(page, 'pause');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await advance(page, 0.1);
  await expect(count(page)).toHaveText('');
});

test('a throttle held through a pause still works, and the closing button does not', async ({ page }) => {
  await installPad(page);
  await open(page, 'autostart=1');
  await advance(page, 4);
  await page.keyboard.down('KeyW');
  await advance(page, 0.5);
  await page.keyboard.press('Escape');
  await onScreen(page, 'pause');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await advance(page, 0.1);
  expect((await state(page)).input.throttle).toBe(1);
  await page.keyboard.up('KeyW');
  // Controller: RT held, A closes the menu. A is also drift.
  await page.evaluate(() => { window.__pad.connected = true; window.__pad.buttons[7] = 1; });
  await advance(page, 0.1);
  await press(page, 9);
  await onScreen(page, 'pause');
  await page.evaluate(() => { window.__pad.buttons[0] = 1; });
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  await advance(page, 0.1);
  const { input } = await state(page);
  expect(input.throttle).toBeGreaterThan(0.9);
  expect(input.drift).toBe(false);
});

test('one controller shown as two devices presses once', async ({ page }) => {
  await installPad(page);
  await page.addInitScript(() => {
    const one = navigator.getGamepads.bind(navigator);
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => { const p = one()[0]; return p ? [p, { ...p, index: 1, id: 'DualSense Wireless Controller (Vendor: 054c)' }] : [null, null]; } });
  });
  await open(page);
  await page.evaluate(() => { window.__pad.connected = true; window.__pad.buttons[0] = 1; });
  await onScreen(page, 'tracks');
  await page.waitForTimeout(600);
  expect((await state(page)).screen).toBe('tracks');
});

test('restart clears effects; results go back to the menu', async ({ page }) => {
  await open(page, 'autostart=1&laps=1&bot=1');
  await advance(page, 5);
  await page.evaluate(() => { const o = window.__overdrive; o.setInput({ throttle: 1, steer: 1, drift: true }); o.advance(0.8); });
  await page.keyboard.press('Escape');
  await onScreen(page, 'pause');
  await page.locator('[data-nav=restart]').click();
  await expect.poll(async () => (await state(page)).race?.phase).toBe('countdown');
  await advance(page, 0.1);
  expect(await state(page).then((s) => [s.fx.smoke, s.fx.skid, s.fx.sparks])).toEqual([0, 0, 0]);
  await page.evaluate(() => window.__overdrive.setInput(null));
  await advance(page, 70);
  expect((await me(page)).laps).toBe(1);
  await onScreen(page, 'results');
  await page.keyboard.press('Escape');
  await onScreen(page, 'start');
});

test('rival strength runs 0 to 100, damage has three levels, and both are saved', async ({ page }) => {
  await open(page);
  await page.locator('[data-nav=play]').click();
  await onScreen(page, 'tracks');
  const strength = page.locator('[data-nav=difficulty] b'), damage = page.locator('[data-nav=damage] b');
  await expect(strength).toHaveText('50');
  await expect(damage).toHaveText('Light');
  await shot(page, 'screen-tracks-sliders');
  for (const id of ['harbor-nine', 'skybridge', 'difficulty']) {
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await state(page)).focus).toBe(id);
  }
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  await expect(strength).toHaveText('100');
  for (let i = 0; i < 22; i++) await page.keyboard.press('ArrowLeft');
  await expect(strength).toHaveText('0');
  const bar = (await page.locator('[data-nav=difficulty] .bar').boundingBox())!;
  await page.mouse.click(bar.x + bar.width * 0.8, bar.y + bar.height / 2);
  await expect(strength).toHaveText('80');
  await page.locator('[data-nav=units]').click();
  await expect(page.locator('[data-nav=units] b')).toHaveText('mph');
  await page.locator('[data-nav=damage]').click();
  await expect(damage).toHaveText('Realistic');
  await open(page);
  await page.locator('[data-nav=play]').click();
  await expect(strength).toHaveText('80');
  await expect(damage).toHaveText('Realistic');
  await page.locator('[data-nav=damage]').click();
  await expect(damage).toHaveText('Off');
});

test('crashing damages the car, shows it, and Off repairs it; Time Trial has none', async ({ page }) => {
  const problems = watch(page);
  const crash = (yaw: number, vf: number) => page.evaluate(([yaw, vf]) => { const o = window.__overdrive; o.setCar({ x: 0, z: 0, yaw, vf, vr: 0, yawRate: 0, i: 125 }); o.setInput(null); o.advance(1); return o.getState().race!.cars[0]!; }, [yaw, vf] as const);
  await open(page, 'track=overdrive-oval&damage=realistic&autostart=1&quality=high');
  await advance(page, 4);
  await expect(page.locator('.hud-damage')).toBeVisible();
  const c = await crash(-1.1, 60);
  expect(c.damage.front).toBeGreaterThan(0.4);
  expect(c.wear.speed).toBeLessThan(0.9);
  await shot(page, 'damage-front');
  await page.keyboard.press('Escape');
  await onScreen(page, 'pause');
  await page.locator('[data-nav=settings]').click();
  await onScreen(page, 'settings');
  await page.locator('[data-nav=damage]').click();
  await expect(page.locator('[data-nav=damage] b')).toHaveText('Off');
  await shot(page, 'screen-settings-damage');
  expect((await me(page)).wear.speed).toBe(1);
  await open(page, 'track=overdrive-oval&damage=realistic&mode=trial&autostart=1');
  await advance(page, 4);
  await expect(page.locator('.hud-damage')).toBeHidden();
  expect((await crash(-1.1, 60)).damage.front).toBe(0);
  expect(problems).toEqual([]);
});

test('car select and results fit small windows', async ({ page }) => {
  const problems = watch(page);
  for (const [width, height] of [[800, 600], [600, 1000], [640, 360], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.keyboard.press('Enter');
    await onScreen(page, 'tracks');
    await shot(page, `size-${width}x${height}-tracks`);
    const hints = (await page.locator('.screen-tracks .hints').boundingBox())!;
    for (const item of await page.locator('.screen-tracks h1, .screen-tracks [data-nav]').all()) {
      const b = (await item.boundingBox())!;
      expect(Math.min(b.x, b.y)).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
      expect(b.y + b.height).toBeLessThanOrEqual(hints.y);
    }
    await page.keyboard.press('Enter');
    await onScreen(page, 'cars');
    const panel = (await page.locator('.info').boundingBox())!, tabs = (await page.locator('.tabs').boundingBox())!;
    expect(panel.y + panel.height).toBeLessThanOrEqual(tabs.y);
    expect(panel.y).toBeGreaterThanOrEqual(0);
    await page.waitForTimeout(200);
    await shot(page, `size-${width}x${height}-cars`);
  }
  expect(problems).toEqual([]);
});

test('the mini-map can turn with the player, and the choice is changed mid-race and saved', async ({ page }) => {
  const problems = watch(page);
  await open(page, 'track=neon-city&bot=1&autostart=1');
  await advance(page, 5);
  const turn = () => page.locator('.hud-map svg > g').getAttribute('transform');
  expect(await turn()).toBeNull();
  await expect(page.locator('.hud-map .arrow')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.locator('[data-nav=settings]').click();
  await expect(page.locator('[data-nav=minimap] b')).toHaveText('Whole track');
  await page.locator('[data-nav=minimap]').click();
  await expect(page.locator('[data-nav=minimap] b')).toHaveText('Turns with you');
  await page.keyboard.press('Escape');
  await page.locator('[data-nav=resume]').click();
  for (const s of [1, 7, 5]) {
    await advance(page, s);
    // Heading at the top: the map is turned by exactly the car's own heading.
    const yaw = (((await me(page)).yaw * 180) / Math.PI) % 360, angle = Number(/rotate\(([-\d.]+)/.exec((await turn())!)![1]) % 360;
    expect(Math.abs(((angle - yaw + 540) % 360) - 180)).toBeLessThan(1);
    // And the player's arrow stays put, pointing up.
    const map = (await page.locator('.hud-map').boundingBox())!, arrow = (await page.locator('.hud-map .arrow').boundingBox())!;
    expect(Math.abs(arrow.x + arrow.width / 2 - map.x - map.width / 2)).toBeLessThan(2);
    expect(arrow.y + arrow.height / 2).toBeGreaterThan(map.y + map.height * 0.55);
  }
  await shot(page, 'hud-turning-map');
  await open(page);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('overdrive.v1')!).settings.miniMap)).toBe('turn');
  expect(problems).toEqual([]);
});
