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

test('the difficulty arrows go both ways with a mouse', async ({ page }) => {
  await open(page);
  await page.locator('[data-nav=play]').click();
  await onScreen(page, 'tracks');
  const v = page.locator('[data-nav=difficulty] b'), b = (await v.boundingBox())!, before = await v.textContent();
  await page.mouse.click(b.x + 6, b.y + b.height / 2);
  const down = await v.textContent();
  expect([before, down]).toEqual(['Normal', 'Easy']);
  const c = (await v.boundingBox())!;
  await page.mouse.click(c.x + c.width - 4, c.y + c.height / 2);
  await expect(v).toHaveText('Normal');
});

test('car select and results fit small windows', async ({ page }) => {
  const problems = watch(page);
  for (const [width, height] of [[800, 600], [600, 1000], [640, 360], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.keyboard.press('Enter');
    await onScreen(page, 'tracks');
    await shot(page, `size-${width}x${height}-tracks`);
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
