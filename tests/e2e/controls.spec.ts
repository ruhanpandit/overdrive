import { expect, test } from '@playwright/test';
import { advance, installPad, onScreen, open, press, shot, state } from './helpers';

test('keys can be changed, are saved, and drive the car', async ({ page }) => {
  await open(page);
  await page.locator('[data-nav=settings]').click();
  await page.locator('[data-nav=controls]').click();
  await onScreen(page, 'controls');
  const note = page.locator('.screen-controls .notice');
  // With the keyboard alone, and without the chosen key also working the menu.
  await page.locator('[data-nav=key-accelerate-0]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.waiting')).toHaveCount(1);
  await shot(page, 'screen-controls-waiting');
  await page.keyboard.press('F5');
  await expect(note).toContainText('Press another');
  await page.keyboard.press('KeyI');
  await expect(note).toContainText('Accelerate is now I');
  await expect(page.locator('.focused')).toHaveAttribute('data-nav', 'key-accelerate-0');
  // A key in use changes places.
  await page.locator('[data-nav=key-boost-0]').click();
  await page.keyboard.press('Space');
  await expect(note).toContainText('Drift is Left Shift');
  // Escape cancels the wait without leaving the page.
  await page.locator('[data-nav=key-camera-0]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.waiting')).toHaveCount(0);
  await onScreen(page, 'controls');
  await expect(page.locator('[data-nav=key-camera-0]')).toHaveText('V');

  await page.goto('/?test=1&autostart=1&mode=trial');
  await page.waitForFunction(() => window.__overdrive?.getState().stage === 'race');
  await advance(page, 3.2);
  await page.keyboard.down('KeyI');
  await advance(page, 0.2);
  expect((await state(page)).input.throttle).toBe(1);
  await page.keyboard.up('KeyI');
  await page.keyboard.down('KeyW');
  await page.keyboard.down('Space');
  await advance(page, 0.2);
  const s = await state(page);
  expect(s.input.throttle).toBe(0);
  expect(s.input.boost).toBe(true);
  expect(s.input.drift).toBe(false);
});

test('one controller button can be changed with the controller, and defaults come back', async ({ page }) => {
  await installPad(page);
  await open(page);
  await press(page, 13);
  await page.locator('[data-nav=settings]').click();
  await page.locator('[data-nav=controls]').click();
  await page.locator('[data-nav=pad-boost]').focus();
  await press(page, 0);
  await expect(page.locator('.waiting')).toHaveCount(1);
  await press(page, 5);
  await expect(page.locator('[data-nav=pad-boost]')).toHaveText('RB');
  await expect(page.locator('[data-nav=pad-drift]')).toHaveText('A');
  await onScreen(page, 'controls');
  await page.locator('[data-nav=defaults]').click();
  await expect(page.locator('[data-nav=pad-boost]')).toHaveText('X');
  await expect(page.locator('[data-nav=pad-drift]')).toHaveText('ARB');
});

test('full screen turns on and off from the menu, settings and its key', async ({ page }) => {
  await open(page);
  const full = () => page.evaluate(() => !!document.fullscreenElement);
  const corner = page.locator('[data-nav=fullscreen]');
  await expect(corner).toHaveText('Enter full screen');
  await shot(page, 'screen-start-fullscreen-button');
  await corner.click();
  await expect.poll(full).toBe(true);
  await expect(corner).toHaveText('Exit full screen');
  await shot(page, 'screen-start-fullscreen-exit');
  // Leaving and coming back by any other way changes the words too, and so does opening the menu while already in full screen.
  await page.evaluate(() => document.exitFullscreen());
  await expect(corner).toHaveText('Enter full screen');
  await page.keyboard.press('KeyF');
  await expect(corner).toHaveText('Exit full screen');
  await page.locator('[data-nav=settings]').click();
  await page.keyboard.press('Escape');
  await expect(corner).toHaveText('Exit full screen');
  await page.locator('[data-nav=settings]').click();
  await expect(page.locator('[data-nav=fullscreen] b')).toHaveText('On');
  await page.locator('[data-nav=fullscreen]').click();
  await expect.poll(full).toBe(false);
  await expect(page.locator('[data-nav=fullscreen] b')).toHaveText('Off');
  await page.keyboard.press('KeyF');
  await expect.poll(full).toBe(true);
  await page.keyboard.press('KeyF');
  await expect.poll(full).toBe(false);
});

test('leaving full screen outside the game pauses the race', async ({ page }) => {
  await open(page, 'autostart=1&mode=trial');
  await page.waitForFunction(() => window.__overdrive?.getState().stage === 'race');
  await advance(page, 3.2);
  await page.keyboard.press('KeyF');
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await onScreen(page, 'pause');
});
