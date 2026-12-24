import { expect, test } from '@playwright/test';
import { advance, driveLaps, giveTrack, installPad, me, open, press, shot, state, watch } from './helpers';

test('keyboard drives a full lap, facing forward, and right means right on screen', async ({ page }) => {
  const problems = watch(page);
  await open(page, 'autostart=1&mode=trial&track=neon-city');
  await giveTrack(page, 'neon-city');
  await advance(page, 3.1);
  await shot(page, 'grid');
  await page.keyboard.down('ArrowUp');
  await advance(page, 2.5);
  const a = await me(page);
  expect(a.vf).toBeGreaterThan(25);
  expect(a.progress).toBeGreaterThan(-5);
  await page.keyboard.down('ArrowRight');
  await advance(page, 0.35);
  const b = await me(page);
  // Facing +Z, right is -X, and yaw falls.
  expect(b.yaw).toBeLessThan(a.yaw - 0.05);
  await advance(page, 0.25);
  expect((await me(page)).d).toBeGreaterThan(a.d + 0.5);
  await shot(page, 'steer-right');
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('ArrowUp');
  await driveLaps(page, 1, 'keyboard');
  const c = await me(page);
  expect(c.laps).toBe(1);
  expect(c.best).toBeGreaterThan(35);
  expect(c.best).toBeLessThan(75);
  expect(problems).toEqual([]);
});

test('a mocked Xbox controller drives a full lap with analog input', async ({ page }) => {
  const problems = watch(page);
  await installPad(page);
  await open(page, 'autostart=1&mode=trial&track=overdrive-oval');
  await giveTrack(page, 'overdrive-oval');
  await advance(page, 3.1);
  await page.evaluate(() => { window.__pad.connected = true; window.__pad.buttons[7] = 0.52; });
  await advance(page, 0.5);
  const s = await state(page);
  expect(s.device).toBe('xbox');
  expect(s.input.throttle).toBeCloseTo(0.5, 2);
  await driveLaps(page, 1, 'pad');
  expect((await me(page)).laps).toBe(1);
  expect(problems).toEqual([]);
});

test('every race control works on keyboard and controller', async ({ page }) => {
  await installPad(page, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)');
  await open(page, 'autostart=1&mode=trial&track=overdrive-oval');
  await advance(page, 3.1);
  await page.keyboard.down('KeyW');
  await advance(page, 3);
  await page.keyboard.down('Space');
  await page.keyboard.down('KeyD');
  await advance(page, 0.5);
  expect((await me(page)).drifting).toBe(true);
  expect((await me(page)).boost).toBeGreaterThan(0.02);
  await page.keyboard.up('Space');
  await page.keyboard.up('KeyD');
  await page.keyboard.down('ShiftLeft');
  await advance(page, 0.05);
  expect((await me(page)).boosting).toBe(true);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.press('KeyV');
  await expect.poll(async () => (await state(page)).camera).toBe('far');
  await page.keyboard.press('KeyR');
  await expect.poll(async () => Math.abs((await me(page)).d)).toBeLessThan(0.01);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyS');
  await advance(page, 4);
  expect((await me(page)).vf).toBeLessThan(-5);
  await expect(page.locator('.wrong')).toBeVisible();
  await page.keyboard.up('KeyS');

  // Controller: Triangle changes camera, Create resets, Cross and R1 both drift, Square boosts.
  await press(page, 3);
  await expect.poll(async () => (await state(page)).camera).toBe('hood');
  await press(page, 8);
  await expect.poll(async () => (await me(page)).vf).toBeCloseTo(8, 0);
  expect((await state(page)).device).toBe('playstation');
  await page.evaluate(() => { window.__pad.buttons[7] = 1; });
  await advance(page, 3);
  for (const b of [0, 5]) {
    await page.evaluate((i) => { window.__pad.buttons[i] = 1; window.__pad.axes[0] = 0.8; }, b);
    await advance(page, 0.2);
    expect((await me(page)).drifting).toBe(true);
    await page.evaluate((i) => { window.__pad.buttons[i] = 0; window.__pad.axes[0] = 0; }, b);
    await advance(page, 0.6);
    expect((await me(page)).drifting).toBe(false);
  }
  await page.evaluate(() => { window.__pad.buttons[2] = 1; });
  await advance(page, 0.05);
  expect((await me(page)).boosting).toBe(true);
  expect(await page.evaluate(() => window.__rumbles)).toBeGreaterThan(0);
});
