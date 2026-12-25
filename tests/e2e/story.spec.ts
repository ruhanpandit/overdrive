import { expect, test, type Page } from '@playwright/test';
import { EPISODES, STORY_EVENTS } from '../../src/data/story';
import { advance, installPad, me, onScreen, open, press, shot, state, watch } from './helpers';

/** Starts with every event before `id` won. */
const upTo = (page: Page, id: string) => page.addInitScript((story) => {
  if (!localStorage.getItem('overdrive.v1')) localStorage.setItem('overdrive.v1', JSON.stringify({ version: 1, story }));
}, Object.fromEntries(STORY_EVENTS.slice(0, STORY_EVENTS.findIndex((e) => e.id === id)).map((e) => [e.id, 3])));
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('overdrive.v1')!).story as Record<string, number>);
const focus = (page: Page, id: string) => expect.poll(async () => (await state(page)).focus).toBe(id);

test('story with the keyboard: season, briefing, car, race, stars, and it is all saved', async ({ page }) => {
  const problems = watch(page);
  await open(page, 'bot=1');
  await page.keyboard.press('ArrowDown');
  await focus(page, 'story');
  await page.keyboard.press('Enter');
  await onScreen(page, 'season');
  await focus(page, '1-1');
  await shot(page, 'story-season');
  // Later episodes and the main event are locked.
  await page.locator('[data-nav="1-3"]').click({ force: true });
  await onScreen(page, 'season');
  await page.keyboard.press('ArrowUp');
  await focus(page, 'episode-6');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.episode:visible .event.locked')).toHaveCount(3);
  await page.locator('[data-nav=episode-1]').click();
  await focus(page, '1-1');
  await page.keyboard.press('Enter');
  await onScreen(page, 'briefing');
  await page.waitForTimeout(400);
  await shot(page, 'story-briefing');
  await page.keyboard.press('Enter');
  await onScreen(page, 'cars');
  await expect(page.locator('.tabs .item')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).stage).toBe('race');
  await advance(page, 130);
  await onScreen(page, 'story-results');
  await shot(page, 'story-results');
  const p = await me(page);
  expect(p.laps).toBe(2);
  expect(p.position).toBeLessThanOrEqual(3);
  const stars = 4 - p.position;
  expect(await saved(page)).toEqual({ '1-1': stars });
  await page.keyboard.press('Enter');
  await onScreen(page, 'season');
  await focus(page, '1-2');
  await expect(page.locator('[data-nav="1-1"] .stars i.on')).toHaveCount(stars);

  // Quick races keep every car, whatever the story has unlocked.
  await open(page);
  await page.locator('[data-nav=play]').click();
  await page.locator('[data-nav=neon-city]').click();
  await expect(page.locator('.tabs .item')).toHaveCount(4);
  await open(page);
  await page.locator('[data-nav=story]').click();
  await expect(page.locator('[data-nav="1-1"] .stars i.on')).toHaveCount(stars);
  expect(problems).toEqual([]);
});

test('knockout with a controller: cuts on time, cut cars vanish, last place loses', async ({ page }) => {
  const problems = watch(page);
  await installPad(page);
  await upTo(page, '2-2');
  await open(page);
  await press(page, 13);
  await focus(page, 'story');
  await press(page, 0);
  await onScreen(page, 'season');
  await focus(page, '2-2');
  await press(page, 0);
  await onScreen(page, 'briefing');
  await press(page, 0);
  await onScreen(page, 'cars');
  await expect(page.locator('.tabs .item')).toHaveCount(2);
  await press(page, 0);
  await expect.poll(async () => (await state(page)).stage).toBe('race');
  await advance(page, 35);
  await expect(page.locator('.aim.danger')).toBeVisible();
  await shot(page, 'story-knockout');
  // Sit still: first car out.
  await advance(page, 7);
  await onScreen(page, 'story-results');
  expect((await me(page)).out).toBeCloseTo(35, 0);
  await expect(page.locator('.results h1')).toHaveText('Out in 6th');
  await expect(page.locator('.verdict .stars i.on')).toHaveCount(0);
  expect((await saved(page))['2-2']).toBeUndefined();
  await focus(page, 'retry');
  await press(page, 1);
  await onScreen(page, 'season');
  await focus(page, '2-2');

  await open(page, 'bot=1');
  await page.locator('[data-nav=story]').click();
  await page.locator('[data-nav="2-2"]').click();
  await page.locator('[data-nav=go]').click();
  await page.locator('[data-nav=zenra]').click();
  await expect.poll(async () => (await state(page)).stage).toBe('race');
  await advance(page, 39);
  const s = (await state(page)).race!;
  expect(s.running).toBe(5);
  await expect(page.locator('.hud-map circle[visibility=hidden]')).toHaveCount(1);
  await advance(page, 85);
  await onScreen(page, 'story-results');
  expect((await saved(page))['2-2']).toBeGreaterThan(0);
  await shot(page, 'story-knockout-results');
  expect(problems).toEqual([]);
});

test('a main event hands over its car and opens the next episode; the last one crowns a champion', async ({ page }) => {
  const problems = watch(page);
  const play = async (id: string) => {
    await page.keyboard.press('ArrowDown');
    await focus(page, 'story');
    await page.keyboard.press('Enter');
    await onScreen(page, 'season');
    await focus(page, id);
    await page.keyboard.press('Enter');
    await onScreen(page, 'briefing');
    await page.keyboard.press('Enter');
    await onScreen(page, 'cars');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await state(page)).stage).toBe('race');
  };
  await upTo(page, '1-3');
  await open(page, 'bot=1&laps=1');
  await play('1-3');
  await advance(page, 60);
  await onScreen(page, 'story-results');
  await expect(page.locator('.opened li')).toHaveText(['Retura-E is yours to drive', `Episode 2 open: ${EPISODES[1]!.name}`]);
  await shot(page, 'story-unlock');
  await page.keyboard.press('Enter');
  await onScreen(page, 'season');
  await focus(page, '2-1');

  // Hot laps show the time to beat. Pausing offers the way back to the season.
  await page.evaluate(() => localStorage.clear());
  await page.evaluate((s) => localStorage.setItem('overdrive.v1', JSON.stringify({ version: 1, story: s })), Object.fromEntries(STORY_EVENTS.slice(0, 6).map((e) => [e.id, 3])));
  await open(page, 'bot=1');
  await play('3-1');
  await advance(page, 90);
  await expect(page.locator('.aim')).toBeVisible();
  await shot(page, 'story-hotlap');
  await page.keyboard.press('Escape');
  await onScreen(page, 'pause');
  await page.locator('[data-nav=quit]').click();
  await onScreen(page, 'season');
  await focus(page, '3-1');

  await page.evaluate((s) => localStorage.setItem('overdrive.v1', JSON.stringify({ version: 1, story: s, last: { track: 'neon-city', car: 'zenra', difficulty: 50 } })), Object.fromEntries(STORY_EVENTS.slice(0, 17).map((e) => [e.id, 3])));
  await open(page, 'bot=1');
  await play('6-3');
  expect((await state(page)).race!.cars.map((c) => c.name)).toEqual(['You', 'Onyx']);
  await advance(page, 150);
  await onScreen(page, 'story-results');
  await expect(page.locator('.results h1')).toHaveText('Season champion');
  await shot(page, 'story-champion');
  expect(problems).toEqual([]);
});

test('story screens fit small windows', async ({ page }) => {
  await upTo(page, '2-2');
  for (const [width, height] of [[800, 600], [600, 1000], [640, 360], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.locator('[data-nav=story]').click();
    await onScreen(page, 'season');
    await shot(page, `story-size-${width}x${height}-season`);
    const under = (await page.locator('.under').boundingBox())!, hints = (await page.locator('.hints').boundingBox())!, title = (await page.locator('h1').boundingBox())!;
    expect(under.y + under.height).toBeLessThanOrEqual(hints.y);
    expect(title.y).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Enter');
    await onScreen(page, 'briefing');
    await shot(page, `story-size-${width}x${height}-briefing`);
    const b = (await page.locator('[data-nav=go]').boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(height);
  }
});
