import { expect, test } from '@playwright/test';
import { advance, me, onScreen, open, shot, state, watch } from './helpers';

test('best laps, ghosts and settings survive a reload', async ({ page }) => {
  await open(page, 'autostart=1&bot=1&mode=trial&track=overdrive-oval');
  await advance(page, 80);
  const best = (await me(page)).best;
  expect(best).toBeGreaterThan(25);
  await shot(page, 'trial-ghost');
  await page.keyboard.press('Escape');
  await onScreen(page, 'pause');
  await page.locator('[data-nav=settings]').click();
  await page.locator('[data-nav=units]').click();
  await page.locator('[data-nav=shake]').click();

  await open(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await onScreen(page, 'tracks');
  const shown = await page.locator('[data-nav=overdrive-oval] dd').nth(1).textContent();
  expect(shown).toBe(`0:${best.toFixed(3).padStart(6, '0')}`);
  await page.locator('[data-nav=overdrive-oval]').click();
  await page.locator('[data-nav=zenra]').click();
  await expect.poll(async () => (await state(page)).stage).toBe('race');
  expect((await state(page)).ghost).toBeCloseTo(best, 5);
  await expect(page.locator('.speed span')).toHaveText('mph');
});

for (const [name, value] of [['corrupt', '{"version":1,"records":{"neon-city":{"lap":"x"}},"settings":'], ['hostile', '{"version":1,"settings":{"master":9,"quality":"ultra"},"records":{"neon-city":{"lap":-4,"car":"tank","ghost":{"data":["a"]}}},"pads":{"p":{"accelerate":5}},"last":{"track":"moon","car":null}}'], ['wrong type', '[1,2,3]']] as const) {
  test(`${name} storage falls back to defaults`, async ({ page }) => {
    const problems = watch(page);
    await page.addInitScript((v) => localStorage.setItem('overdrive.v1', v), value);
    await open(page, 'autostart=1&bot=1&laps=1&track=overdrive-oval');
    await advance(page, 60);
    await onScreen(page, 'results');
    expect(problems).toEqual([]);
  });
}

test('saving keeps what another version of the game stored', async ({ page }) => {
  await open(page);
  await page.evaluate(() => localStorage.setItem('overdrive.v1', '{"version":1,"story":{"1-1":3},"seen":["ep1-open"]}'));
  await open(page);
  await page.locator('[data-nav=settings]').click();
  await page.locator('[data-nav=units]').click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('overdrive.v1')!) as { story: object; seen: string[]; settings: { units: string } });
  expect(saved).toMatchObject({ story: { '1-1': 3 }, seen: ['ep1-open'], settings: { units: 'mph' } });
});

test('blocked storage does not crash the game', async ({ page }) => {
  const problems = watch(page);
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }));
  await open(page, 'autostart=1&bot=1&laps=1&track=overdrive-oval');
  await advance(page, 60);
  await onScreen(page, 'results');
  expect(problems).toEqual([]);
});
