import { expect, test, type Page } from '@playwright/test';
import { advance, driveLaps, giveTrack, installPad, me, onScreen, open, press, shot, state, watch } from './helpers';

const phase = async (page: Page) => (await state(page)).race?.phase;

test('keyboard only: menu, track, car, countdown, 3 laps, results, race again', async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await giveTrack(page, 'neon-city');
  await onScreen(page, 'start');
  await shot(page, 'screen-start');
  await page.keyboard.press('Enter');
  await onScreen(page, 'tracks');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await state(page)).focus).toBe('desert-run');
  await page.keyboard.press('ArrowLeft');
  for (const id of ['harbor-nine', 'skybridge', 'difficulty']) {
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await state(page)).focus).toBe(id);
  }
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-nav=difficulty] b')).toHaveText('45');
  for (const id of ['skybridge', 'harbor-nine', 'neon-city']) {
    await page.keyboard.press('ArrowUp');
    await expect.poll(async () => (await state(page)).focus).toBe(id);
  }
  await shot(page, 'screen-tracks');
  await page.keyboard.press('Enter');
  await onScreen(page, 'cars');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await state(page)).focus).toBe('quinque');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await state(page)).focus).toBe('zenra');
  await shot(page, 'screen-cars');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).stage).toBe('race');

  // Countdown: inputs are locked, and the player is last on the grid.
  await advance(page, 0.05);
  expect(await phase(page)).toBe('countdown');
  expect((await me(page)).position).toBe(6);
  await page.keyboard.down('ArrowUp');
  await advance(page, 2);
  expect((await me(page)).vf).toBe(0);
  await page.keyboard.up('ArrowUp');
  await driveLaps(page, 3, 'keyboard');
  expect(await phase(page)).toBe('finished');
  expect((await me(page)).laps).toBe(3);
  await advance(page, 3);
  await onScreen(page, 'results');
  await expect(page.locator('.results tbody tr')).toHaveCount(6);
  await shot(page, 'screen-results');
  await page.keyboard.press('Enter');
  await expect.poll(() => phase(page)).toBe('countdown');
  expect((await me(page)).laps).toBe(0);
  expect(problems).toEqual([]);
});

test('controller only: the same flow, plus pause, settings and quit', async ({ page }) => {
  const problems = watch(page);
  await installPad(page);
  await open(page, 'laps=3');
  await giveTrack(page, 'overdrive-oval');
  await onScreen(page, 'start');
  await press(page, 13);
  await expect.poll(async () => (await state(page)).focus).toBe('story');
  await press(page, 13);
  await expect.poll(async () => (await state(page)).focus).toBe('trial');
  await expect(page.locator('.hints')).toHaveAttribute('data-device', 'xbox');
  await expect(page.locator('.hints .xb-A')).toBeVisible();
  await press(page, 12);
  await press(page, 12);
  await press(page, 0);
  await onScreen(page, 'tracks');
  // The left stick moves focus too.
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => { window.__pad.axes[0] = 1; });
    await page.waitForTimeout(90);
    await page.evaluate(() => { window.__pad.axes[0] = 0; });
    await page.waitForTimeout(90);
  }
  await expect.poll(async () => (await state(page)).focus).toBe('overdrive-oval');
  await press(page, 0);
  await onScreen(page, 'cars');
  await press(page, 1);
  await onScreen(page, 'tracks');
  await press(page, 0);
  await onScreen(page, 'cars');

  // Confirm held into the race must not drift until it is released.
  await page.evaluate(() => { window.__pad.buttons[0] = 1; });
  await expect.poll(async () => (await state(page)).stage).toBe('race');
  await advance(page, 3.2);
  expect((await state(page)).input.drift).toBe(false);
  await page.evaluate(() => { window.__pad.buttons[0] = 0; });
  await advance(page, 0.1);
  await page.evaluate(() => { window.__pad.buttons[0] = 1; });
  await advance(page, 0.05);
  expect((await state(page)).input.drift).toBe(true);
  await page.evaluate(() => { window.__pad.buttons[0] = 0; });

  await press(page, 9);
  await onScreen(page, 'pause');
  const frozen = (await state(page)).race!.time;
  await advance(page, 1);
  expect((await state(page)).race!.time).toBe(frozen);
  await shot(page, 'screen-pause');
  await press(page, 13);
  await press(page, 13);
  await press(page, 0);
  await onScreen(page, 'settings');
  await press(page, 1);
  await onScreen(page, 'pause');
  await press(page, 1);
  await expect.poll(async () => (await state(page)).paused).toBe(false);

  await driveLaps(page, 3, 'pad');
  await advance(page, 3);
  await onScreen(page, 'results');
  await press(page, 0);
  await expect.poll(() => phase(page)).toBe('countdown');
  await press(page, 9);
  await onScreen(page, 'pause');
  await press(page, 12);
  await expect.poll(async () => (await state(page)).focus).toBe('quit');
  await press(page, 0);
  await onScreen(page, 'start');
  expect(problems).toEqual([]);
});

test('unplugging the active controller pauses and says so; switching devices needs no setting', async ({ page }) => {
  await installPad(page);
  await open(page, 'autostart=1&track=overdrive-oval');
  await advance(page, 3.2);
  await page.evaluate(() => { window.__pad.connected = true; window.__pad.buttons[7] = 1; });
  await advance(page, 1);
  expect((await state(page)).device).toBe('xbox');
  await page.evaluate(() => { window.__pad.connected = false; });
  await onScreen(page, 'pause');
  await expect(page.locator('.notice')).toContainText('Controller disconnected');
  await shot(page, 'pad-lost');
  // A pause nobody asked for ignores presses for its first moment.
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  const v = (await me(page)).vf;
  await page.keyboard.down('KeyW');
  await advance(page, 0.5);
  expect((await me(page)).vf).toBeGreaterThan(v);
  expect((await state(page)).device).toBe('keyboard');
});

test('an unknown controller is offered remapping, and the mapping is saved', async ({ page }) => {
  await installPad(page, 'Odd Pad (Vendor: 1234 Product: 5678)', '');
  await open(page);
  await press(page, 4);
  await onScreen(page, 'remap');
  await expect(page.locator('.prompt')).toContainText('Accelerate');
  await shot(page, 'screen-remap');
  for (const b of [4, 5, 10, 11, 3, 2, 1, 6, 7, 8]) await press(page, b);
  await onScreen(page, 'start');
  await page.goto('/?test=1&autostart=1&mode=trial');
  await page.waitForFunction(() => window.__overdrive?.getState().stage === 'race');
  await advance(page, 3.2);
  await page.evaluate(() => { window.__pad.connected = true; window.__pad.buttons[4] = 1; window.__pad.buttons[11] = 1; });
  await advance(page, 0.2);
  const s = await state(page);
  expect(s.input.throttle).toBe(1);
  expect(s.input.steer).toBe(1);
});

test('mouse works, settings apply and every settings screen renders', async ({ page }) => {
  await open(page);
  await page.locator('[data-nav=settings]').click();
  await onScreen(page, 'settings');
  await page.locator('[data-nav=units]').click();
  await expect(page.locator('[data-nav=units] b')).toHaveText('mph');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-nav=units] b')).toHaveText('km/h');
  await shot(page, 'screen-settings');
  await page.locator('[data-nav=controls]').click();
  await onScreen(page, 'controls');
  await shot(page, 'screen-controls');
  await page.keyboard.press('Escape');
  await onScreen(page, 'settings');
  await page.keyboard.press('Escape');
  await onScreen(page, 'start');
});
