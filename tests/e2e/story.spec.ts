import { expect, test, type Page } from '@playwright/test';
import { beforeEvent, openingOf, SCENES, timing, type Scene } from '../../src/data/scenes';
import { clean } from '../../src/data/speech';
import { EPISODES, STORY_EVENTS } from '../../src/data/story';
import { advance, info, installPad, me, onScreen, open, press, shot, state, watch } from './helpers';

/** Starts with every event before `id` won. */
const upTo = (page: Page, id: string) => page.addInitScript((story) => {
  if (!localStorage.getItem('overdrive.v1')) localStorage.setItem('overdrive.v1', JSON.stringify({ version: 1, story }));
}, Object.fromEntries(STORY_EVENTS.slice(0, STORY_EVENTS.findIndex((e) => e.id === id)).map((e) => [e.id, 3])));
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('overdrive.v1')!).story as Record<string, number>);
const focus = (page: Page, id: string) => expect.poll(async () => (await state(page)).focus).toBe(id);

/** Seconds a scene lasts, or its first shots. */
const lasts = (s: Scene, shots = s.shots.length) => s.shots.slice(0, shots).reduce((t, x, i) => t + timing(s.id, x, i).total, 0);

/** Leaves every cutscene that comes up and waits for the screen after it. */
async function skipTo(page: Page, name: string, skip = () => page.keyboard.press('Escape')): Promise<void> {
  await onScreen(page, 'scene');
  for (let i = 0; i < 3 && (await state(page)).screen === 'scene'; i++) { await skip(); await page.waitForTimeout(250); }
  await onScreen(page, name);
}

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
  await skipTo(page, 'briefing');
  await page.waitForTimeout(400);
  await shot(page, 'story-briefing');
  await page.keyboard.press('Enter');
  await onScreen(page, 'cars');
  await expect(page.locator('.tabs .item')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).stage).toBe('race');
  // Vega comes on the radio early in the race, and goes again.
  const call = STORY_EVENTS[0]!.radio[0]!;
  await expect(page.locator('.radio')).toBeHidden();
  await advance(page, 12);
  await expect(page.locator('.radio')).toBeVisible();
  await expect(page.locator('.radio')).toHaveText(`${call.who}${clean(call.says)}`);
  await shot(page, 'story-radio');
  await advance(page, 10);
  await expect(page.locator('.radio')).toBeHidden();
  await advance(page, 108);
  await onScreen(page, 'story-results');
  await shot(page, 'story-results');
  await expect(page.locator('.odds')).toContainText(STORY_EVENTS[0]!.odds);
  for (const l of STORY_EVENTS[0]!.won) await expect(page.locator('.results')).toContainText(clean(l.says));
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
  await skipTo(page, 'briefing', () => press(page, 1));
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
  await expect(page.locator('[data-nav=go]')).toBeVisible();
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
    await skipTo(page, 'briefing');
    await page.keyboard.press('Enter');
    await onScreen(page, 'cars');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await state(page)).stage).toBe('race');
  };
  await upTo(page, '1-3');
  await open(page, 'bot=1&laps=1');
  await play('1-3');
  await advance(page, 75);
  await onScreen(page, 'story-results');
  await expect(page.locator('.opened li')).toHaveText(['Retura-E is yours to drive', `Episode 2 open: ${EPISODES[1]!.name}`]);
  await shot(page, 'story-unlock');
  await page.keyboard.press('Enter');
  await skipTo(page, 'season');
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
  await page.keyboard.press('Enter');
  await skipTo(page, 'season');
  await expect(page.locator('header p')).toContainText('Season champion');
  expect(problems).toEqual([]);
});

for (const [width, height] of [[800, 600], [600, 1000], [640, 360], [1024, 600]] as const) {
  test(`story screens fit a ${width} by ${height} window`, async ({ page }) => {
    await upTo(page, '2-1');
    await page.setViewportSize({ width, height });
    await open(page);
    await page.locator('[data-nav=story]').click();
    await onScreen(page, 'season');
    await shot(page, `story-size-${width}x${height}-season`);
    const under = (await page.locator('.under').boundingBox())!, hints = (await page.locator('.hints').boundingBox())!, title = (await page.locator('h1').boundingBox())!;
    expect(under.y + under.height).toBeLessThanOrEqual(hints.y);
    expect(title.y).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Enter');
    await onScreen(page, 'scene');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/shots/story-size-${width}x${height}-scene.png` });
    const bar = await page.locator('.screen-scene').evaluate((el) => parseFloat(getComputedStyle(el, '::after').height));
    let titles = 0;
    const fits = async () => {
      const c = (await page.locator('.caption').boundingBox())!, keys = (await page.locator('.hints').boundingBox())!;
      expect(c.y, 'caption stays inside the black bar').toBeGreaterThanOrEqual(height - bar);
      expect(c.y + c.height).toBeLessThanOrEqual(keys.y);
      expect(c.x + c.width).toBeLessThanOrEqual(width);
      const [plate, card] = await page.evaluate(() => ['.plate', '.title'].map((q) => { const e = document.querySelector<HTMLElement>(`.screen-scene ${q}`); const b = e?.getBoundingClientRect(); return b && b.height ? { y: b.y, height: b.height } : null; }));
      if (card) titles++;
      if (plate && card) expect(card.y + card.height, 'title clear of the name plate').toBeLessThanOrEqual(plate.y);
    };
    // The longest line of the season first, in place of the one on screen.
    const longest = SCENES.flatMap((s) => s.shots.flatMap((x) => x.lines.map((l) => clean(l.says)))).reduce((m, t) => (t.length > m.length ? t : m));
    await page.evaluate((t) => { document.querySelector('.caption')!.classList.add('long'); document.querySelector('.caption > span > span')!.textContent = t; }, longest);
    await fits();
    // Then a real walk through both scenes, line by line.
    let steps = 0;
    for (; steps < 60 && (await state(page)).screen === 'scene'; steps++) {
      await page.waitForTimeout(280);
      // The last line may have ended by itself meanwhile, and Enter would then start the event.
      if ((await state(page)).screen !== 'scene') break;
      await page.keyboard.press('Enter');
      await page.waitForTimeout(60);
      if ((await state(page)).screen === 'scene') await fits();
      // The title may come up later in its shot. Wait for it rather than walk past it.
      if (!titles && (await page.evaluate(() => document.querySelector('.screen-scene .title')?.textContent))) { await expect(page.locator('.screen-scene .title')).toBeVisible(); await fits(); }
    }
    expect(steps).toBeGreaterThan(15);
    expect(titles).toBeGreaterThan(0);
    await onScreen(page, 'briefing');
    await shot(page, `story-size-${width}x${height}-briefing`);
    const b = (await page.locator('[data-nav=go]').boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(height);
  });
}

test('cutscenes play once, run by themselves, can be stepped, skipped and watched again, and survive a graphics loss', async ({ page }) => {
  const problems = watch(page, [/THREE.WebGLRenderer: Context (Lost|Restored)/]);
  await open(page);
  await page.locator('[data-nav=story]').click();
  await page.locator('[data-nav="1-1"]').click();
  await onScreen(page, 'scene');
  const line = () => page.locator('.caption > span > span').innerText();
  // Words come up as they are spoken. This is the whole line, with what has not been said yet.
  const whole = () => page.locator('.caption > span > span').textContent();
  await expect(page.locator('.caption')).toContainText('JunoOn air');
  const first = await whole();
  expect(first).toBe(clean(openingOf(0).shots[0]!.lines[0]!.says));
  expect(await line()).toContain('This is the last lap!');
  // By itself, through the crash, to the host.
  const opening = openingOf(0);
  await advance(page, lasts(opening, 4) + 1);
  // Time stands still between advances, so step on until the words are heard.
  const hear = async (words: string) => {
    const heard = () => page.evaluate(() => document.querySelector<HTMLElement>('.caption > span > span')?.innerText ?? '');
    for (let i = 0; i < 80 && !(await heard()).includes(words); i++) await advance(page, 0.25);
    expect(await heard()).toContain(words);
  };
  await hear("I'm Juno");
  await expect(page.locator('.plate')).toContainText('Juno');
  // Enter moves on, but a double tap does not swallow a line.
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await hear('A year ago tonight');
  // The title comes up over the same line.
  await hear('The inquiry');
  await expect(page.locator('.screen-scene .title')).toBeVisible();
  await expect(page.locator('.screen-scene .title')).toContainText('Late Entry');
  const third = await whole();
  expect(third).toContain('A year ago tonight');
  // The same line comes back after the graphics do.
  await page.evaluate(() => {
    const g = document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    g.loseContext();
    setTimeout(() => g.restoreContext(), 300);
  });
  await page.waitForTimeout(500);
  await onScreen(page, 'scene');
  expect(await whole()).toBe(third);
  await expect(page.locator('.screen-scene > .hints')).toHaveCount(1);
  await advance(page, 0.5);
  await page.evaluate(() => window.__overdrive.renderOnce());
  await page.screenshot({ path: 'test-results/shots/story-scene.png' });
  // Left alone, it reaches the briefing.
  await advance(page, lasts(opening) - lasts(opening, 5) + lasts(beforeEvent('1-1')));
  await onScreen(page, 'briefing');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('overdrive.v1')!).seen)).toEqual(['ep1-open', 'ep1-1']);
  await page.keyboard.press('Escape');
  await onScreen(page, 'season');
  await page.locator('[data-nav="1-1"]').click();
  await onScreen(page, 'briefing');
  await page.locator('[data-nav=watch]').click();
  await onScreen(page, 'scene');
  await hear('This is the last lap!');
  expect(await whole()).toBe(first);
  await page.locator('[data-nav=skip]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-nav=skip]').click();
  await onScreen(page, 'briefing');
  // Nothing of the cast is left on the track when the race starts.
  await page.locator('[data-nav=go]').click();
  await page.locator('[data-nav=zenra]').click();
  await expect.poll(async () => (await state(page)).stage).toBe('race');
  await advance(page, 2);
  await shot(page, 'story-after-scene');
  expect(problems).toEqual([]);
});

/** Listens to what reaches the speakers. */
const meter = (page: Page) => page.addInitScript(() => {
  const connect = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => AudioNode;
  AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
    if (a[0] instanceof AudioDestinationNode) {
      const tap = new AnalyserNode(this.context, { fftSize: 2048 });
      connect.call(this, tap);
      (window as unknown as { __loud: () => number }).__loud = () => { const d = new Float32Array(2048); tap.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, v) => s + v * v, 0) / 2048); };
    }
    return connect.call(this, ...a);
  } as typeof AudioNode.prototype.connect;
});
const loudest = (page: Page, ms: number) => page.evaluate(async (t) => { let m = 0; for (const end = performance.now() + t; performance.now() < end;) { m = Math.max(m, (window as unknown as { __loud: () => number }).__loud()); await new Promise((r) => setTimeout(r, 30)); } return m; }, ms);

test('cutscenes are spoken over engine sound, stop cleanly, and only click when a recording is missing', async ({ page }) => {
  const problems = watch(page, [/Failed to load resource.*404/]);
  await meter(page);
  // Music off, so whatever is heard belongs to the scene.
  await page.addInitScript(() => { if (!localStorage.getItem('overdrive.v1')) localStorage.setItem('overdrive.v1', JSON.stringify({ version: 1, settings: { music: 0 } })); });
  await open(page);
  await page.locator('[data-nav=story]').click();
  await page.waitForTimeout(500);
  expect(await loudest(page, 300)).toBeLessThan(0.002);
  await page.locator('[data-nav="1-1"]').click();
  await onScreen(page, 'scene');
  await expect.poll(async () => (await info(page)).audio.spoken).toBe(1);
  expect(await loudest(page, 1200)).toBeGreaterThan(0.03);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await info(page)).audio.spoken).toBe(2);
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await onScreen(page, 'briefing');
  expect((await info(page)).audio.scene).toBe(false);
  // Only the (silent) music is still running.
  await expect.poll(async () => (await info(page)).audio.sources).toBe(1);
  await page.waitForTimeout(300);
  expect(await loudest(page, 300)).toBeLessThan(0.002);

  const before = (await info(page)).audio.spoken;
  await page.route('**/assets/voice/**', (r) => r.fulfill({ status: 404, body: '' }));
  await page.locator('[data-nav=watch]').click();
  await onScreen(page, 'scene');
  const line = await page.locator('.caption').innerText();
  await advance(page, 12);
  expect(await page.locator('.caption').innerText()).not.toBe(line);
  expect((await info(page)).audio.spoken).toBe(before);
  expect(problems).toEqual([]);
});

test('the season can be restarted, after asking, and nothing else is lost', async ({ page }) => {
  await page.addInitScript((story) => {
    if (!localStorage.getItem('overdrive.v1')) localStorage.setItem('overdrive.v1', JSON.stringify({ version: 1, story, seen: ['ep1-open', 'ep1-1'], settings: { units: 'mph' }, records: { 'neon-city': { lap: 45, car: 'retura', ghost: null } }, last: { track: 'neon-city', car: 'goliath', difficulty: 70 } }));
  }, Object.fromEntries(STORY_EVENTS.slice(0, 7).map((e) => [e.id, 3])));
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('overdrive.v1')!));
  await open(page);
  await page.locator('[data-nav=story]').click();
  await focus(page, '3-2');
  await shot(page, 'story-restart-button');
  await page.locator('[data-nav=restart-season]').click();
  await onScreen(page, 'restart');
  await shot(page, 'story-restart');
  // The safe answer is the default, and Back is safe too.
  await focus(page, 'keep');
  await page.keyboard.press('Enter');
  await onScreen(page, 'season');
  expect(Object.keys((await save()).story)).toHaveLength(7);
  await page.locator('[data-nav=restart-season]').click();
  await page.keyboard.press('Escape');
  await onScreen(page, 'season');
  await page.locator('[data-nav=restart-season]').click();
  await page.locator('[data-nav=restart]').click();
  await onScreen(page, 'season');
  await focus(page, '1-1');
  await expect(page.locator('header p')).toHaveText('0 of 54 stars');
  await expect(page.locator('[data-nav=restart-season]')).toHaveCount(0);
  const s = await save();
  expect([s.story, s.seen, s.settings.units, s.records['neon-city'].lap, s.last.difficulty]).toEqual([{}, [], 'mph', 45, 70]);
  await page.keyboard.press('Enter');
  await onScreen(page, 'scene');
});
