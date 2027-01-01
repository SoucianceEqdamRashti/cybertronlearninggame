import { expect, test, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { basename, extname, join } from 'node:path';

const pagesBase = '/cybertronlearninggame/';
const mime: Record<string, string> = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.png': 'image/png', '.wav': 'audio/wav',
};
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const file = pathname.slice(pagesBase.length);
  if (!pathname.startsWith(pagesBase) || (file && file !== 'index.html' && file !== 'sw.js' && file !== `assets/${basename(file)}`)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const asset = file || 'index.html';
    const contents = await readFile(join('dist', asset));
    response.writeHead(200, { 'Content-Type': mime[extname(asset)] ?? 'application/octet-stream' }).end(contents);
  } catch {
    response.writeHead(404).end();
  }
});

test.beforeAll(async () => {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
});
test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

function pagesURL() {
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}${pagesBase}`;
}

async function leaveOneWord(page: Page, language: string, tier: string, answer: string) {
  const bank = await readFile(join('src', 'energon', `${language}.txt`), 'utf8');
  const lines = bank.split(`[${tier}]`)[1].split('[')[0].trim().split(/\r?\n/);
  const seen = lines.map(line => line.split('|')[0]).filter(word => word && word !== answer);
  const key = `cybertron-learning-quest.energon.v1.${language}.${tier}`;
  await page.evaluate(({ key, seen }) => localStorage.setItem(key, JSON.stringify({ seen, last: seen.at(-1) })), { key, seen });
  return key;
}

async function openRescue(page: Page, language: string, difficulty: string, hero: string) {
  await page.locator(`#welcome [lang="${language}"]`).click();
  await page.getByRole('button', { name: language === 'sv-SE' ? 'Energonräddningen' : 'Energon Rescue', exact: true }).click();
  await page.getByRole('button', { name: difficulty, exact: true }).click();
  await page.getByRole('button', { name: hero, exact: true }).click();
}

function letter(page: Page, key: string) {
  return page.locator(`#energon-keyboard [data-letter="${key}"]`);
}

async function expectPatrolAtEnd(page: Page) {
  await expect.poll(() => page.locator('#energon-path').evaluate(path => {
    const trackEnd = path.querySelector('.energon-track i:last-child')!.getBoundingClientRect();
    const bot = path.querySelector('.energon-patrol')!.getBoundingClientRect();
    return Math.abs(Math.round((trackEnd.left + trackEnd.width / 2) - (bot.left + bot.width / 2)));
  })).toBeLessThanOrEqual(5);
}

function loadErrors(page: Page) {
  const failures: string[] = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
  });
  return failures;
}

type Tone = { wave: OscillatorType; pitch?: number; finish?: number };
type AudioProbe = Window & { rescueTones: Tone[] };

async function observeTones(page: Page) {
  await page.addInitScript(() => {
    const observed = window as AudioProbe;
    observed.rescueTones = [];
    const pitches = new WeakMap<AudioParam, number>();
    const finishes = new WeakMap<AudioParam, number>();
    const setPitch = AudioParam.prototype.setValueAtTime;
    const ramp = AudioParam.prototype.exponentialRampToValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, time) {
      pitches.set(this, value);
      return setPitch.call(this, value, time);
    };
    AudioParam.prototype.exponentialRampToValueAtTime = function (value, time) {
      finishes.set(this, value);
      return ramp.call(this, value, time);
    };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when?: number) {
      observed.rescueTones.push({ wave: this.type, pitch: pitches.get(this.frequency), finish: finishes.get(this.frequency) });
      start.call(this, when);
    };
  });
  return () => page.evaluate(() => (window as AudioProbe).rescueTones);
}

async function swedishKey(page: Page, key: string) {
  // Playwright's physical key map uses US keys. Dispatch the event a Swedish layout supplies.
  await page.evaluate(key => { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); }, key);
}

test('desktop plays the maze and both Rescue outcomes with the same settings on Pages', async ({ page }, testInfo) => {
  const failures = loadErrors(page);
  const tones = await observeTones(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(pagesURL());
  await leaveOneWord(page, 'en-GB', 'normal', 'APPLE');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
  await expect(page.locator('#choices canvas')).toHaveCount(5);
  await expect(page.locator('#choices [data-game]')).toHaveText([
    'Maze', 'Energon Rescue', 'Robot Pet Rescue', 'Cybertron Robo Café', 'Cybertron: Lost World',
  ]);
  await page.screenshot({ path: testInfo.outputPath('desktop-picker.png') });
  await page.getByRole('button', { name: 'Maze', exact: true }).click();
  await page.getByRole('button', { name: 'Normal', exact: true }).click();
  await page.getByRole('button', { name: 'Nova', exact: true }).click();
  await expect(page.locator('#maze canvas')).toHaveJSProperty('width', 15 * 32);
  await page.locator('#ready').click();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#briefing')).toBeHidden();
  await page.getByRole('button', { name: 'Game selection' }).click();
  await page.getByRole('button', { name: 'Energon Rescue' }).click();
  await expect(page.locator('.energon-hero canvas')).toHaveAttribute('data-avatar', 'nova');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  await expect(page.getByText('7 misses left')).toBeVisible();
  await expect(page.getByText('Find the letters. Fuel the ship!')).toBeVisible();
  await page.getByRole('button', { name: 'Show hint' }).click();
  await expect(page.getByText(/Hint: A crisp fruit/)).toBeVisible();
  await expect.poll(() => page.locator('.energon-clue img').evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  expect((await page.locator('.energon-stage').boundingBox())!.width).toBeGreaterThan(1120);
  const keyboard = (await page.locator('#energon-keyboard').boundingBox())!;
  expect(keyboard.y + keyboard.height).toBeLessThanOrEqual(768);
  await page.screenshot({ path: testInfo.outputPath('desktop-round.png') });

  await letter(page, 'Z').click();
  await expect(letter(page, 'Z')).toHaveText('Z×');
  await page.keyboard.press('z');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#energon-path')).toHaveAttribute('data-misses', '1');
  await page.clock.install();
  await page.clock.runFor(5_000);
  await expect(page.locator('#energon-path')).toHaveAttribute('data-misses', '1');
  await page.locator('#energon-back').click();
  await page.getByRole('button', { name: 'Maze', exact: true }).click();
  await expect(page.locator('#briefing')).toBeHidden();
  await page.getByRole('button', { name: 'Game selection' }).click();
  await page.getByRole('button', { name: 'Energon Rescue' }).click();
  await expect(page.locator('#energon-path')).toHaveAttribute('data-misses', '1');
  await page.keyboard.press('p');
  for (const key of 'BCDFG') await page.keyboard.press(key);
  const popup = page.getByRole('dialog');
  await expect(popup).toBeHidden();
  await page.keyboard.press('h');
  await expect(letter(page, 'H')).toHaveText('H×');
  await expect(page.locator('#energon-path')).toHaveAttribute('data-misses', '7');
  expect(await popup.isVisible()).toBe(false);
  await expect(page.locator('.energon-hero canvas')).toHaveCSS('animation-name', 'energon-boop');
  await page.keyboard.press('a');
  await expect(popup).toContainText('Boop!');
  await expect(popup).toContainText('APPLE');
  await expect(popup.getByText('Your letters')).toBeVisible();
  await expect(popup.locator('[data-revealed=true]')).toHaveText(['P', 'P']);
  await expect(popup.locator('[data-revealed=false]')).toHaveCount(3);
  expect(await popup.evaluate(dialog => dialog.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('e');
  await expect(popup).toBeVisible();
  await expect(letter(page, 'A')).toHaveAttribute('data-guess', '');
  await expect(letter(page, 'E')).toHaveAttribute('data-guess', '');
  await expect(page.locator('#energon-fuel')).toHaveAttribute('aria-valuenow', '40');
  await expectPatrolAtEnd(page);
  await page.screenshot({ path: testInfo.outputPath('desktop-loss.png') });
  await popup.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Show hint' })).toBeVisible();
  await page.keyboard.press('p');
  await expect(letter(page, 'P')).toHaveText('P✓');
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '40');
  for (const key of 'AL') await page.keyboard.press(key);
  await expect(popup).toBeHidden();
  await page.keyboard.press('e');
  await expect(letter(page, 'E')).toHaveText('E✓');
  await expect(page.locator('#energon-fuel')).toHaveAttribute('aria-valuenow', '100');
  await expect(page.locator('.energon-ship')).toHaveCSS('animation-name', 'energon-liftoff');
  await expect(popup).toContainText('Liftoff!');
  await expect(popup).toContainText('APPLE');
  await expect(popup.getByRole('button', { name: 'Try again' })).toHaveCount(0);
  await expect(popup.locator('[data-revealed=true]')).toHaveCount(5);
  await expect.poll(tones).toHaveLength(12);
  expect((await tones()).at(-1)?.wave).toBe('square');
  await page.screenshot({ path: testInfo.outputPath('desktop-win.png') });
  const historyBeforeBack = await page.evaluate(() => localStorage.getItem('cybertron-learning-quest.energon.v1.en-GB.normal'));
  await popup.getByRole('button', { name: /Games/ }).click();
  await expect(page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('cybertron-learning-quest.energon.v1.en-GB.normal'))).toBe(historyBeforeBack);
  await page.getByRole('button', { name: 'Energon Rescue' }).click();
  await expect(popup).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
  await page.getByRole('button', { name: 'Energon Rescue' }).click();
  await popup.getByRole('button', { name: 'Next word' }).click();
  await page.getByRole('button', { name: 'Show hint' }).click();
  await expect(page.getByText(/Hint:/)).toBeVisible();
  await expect(page.getByText(/Hint: A crisp fruit/)).toHaveCount(0);
  await expect(page).toHaveURL(pagesURL());
  expect(failures).toEqual([]);
});

test('1920×1080 uses the larger screen and Next word also works after a loss', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(pagesURL());
  const deckKey = await leaveOneWord(page, 'sv-SE', 'veryDifficult', 'LÄRAREN SKRIVER PÅ TAVLAN');
  await openRescue(page, 'sv-SE', 'Mycket svår', 'Robot');
  const stage = (await page.locator('.energon-stage').boundingBox())!;
  const keyboard = (await page.locator('#energon-keyboard').boundingBox())!;
  const tile = (await page.locator('#energon-word [data-revealed]').first().boundingBox())!;
  const key = (await letter(page, 'Å').boundingBox())!;
  expect(stage.width).toBeGreaterThan(1650);
  expect(stage.height).toBeGreaterThan(300);
  expect(tile.height).toBeGreaterThan(55);
  expect(key.height).toBeGreaterThan(70);
  expect(keyboard.y + keyboard.height).toBeLessThanOrEqual(1080);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(1080);
  await page.screenshot({ path: testInfo.outputPath('large-desktop.png') });

  await page.setViewportSize({ width: 1366, height: 768 });
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(768);
  await page.screenshot({ path: testInfo.outputPath('laptop-phrase.png') });
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const key of 'ÅÄÖ') await swedishKey(page, key);
  await expect(letter(page, 'Å')).toHaveText('Å✓');
  await expect(letter(page, 'Ä')).toHaveText('Ä✓');
  await expect(letter(page, 'Ö')).toHaveText('Ö×');
  for (const key of 'BCDFGH') await page.keyboard.press(key);
  const popup = page.getByRole('dialog');
  await expect(popup).toContainText('LÄRAREN SKRIVER PÅ TAVLAN');
  await expect(popup.locator('[data-revealed=true]')).toHaveText(['Ä', 'Å']);
  await popup.getByRole('button', { name: 'Nästa ord' }).click();
  await expect(popup).toBeHidden();
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('#energon-path')).toHaveAttribute('data-misses', '0');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).last, deckKey))
    .not.toBe('LÄRAREN SKRIVER PÅ TAVLAN');
});

test.describe('narrow touchscreen', () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true });

  test('Swedish touch play shows a boop, retries KATT, launches, and remembers words on reload', async ({ page }, testInfo) => {
    const failures = loadErrors(page);
    const tones = await observeTones(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(pagesURL());
    const storageKey = await leaveOneWord(page, 'sv-SE', 'easy', 'KATT');
    await page.getByRole('button', { name: 'Svenska', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Labyrint' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Välj ett spel' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('phone-picker.png') });
    await page.getByRole('button', { name: 'Energonräddningen' }).tap();
    await page.getByRole('button', { name: 'Lätt', exact: true }).tap();
    await page.getByRole('button', { name: 'Lyra', exact: true }).tap();
    await expect(page.locator('.energon-hero canvas')).toHaveAttribute('data-avatar', 'lyra');
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv-SE');
    await expect(page.getByText('8 missar kvar')).toBeVisible();
    await expect(page.getByText('Ledtråd: Ett djur som jamar.')).toBeVisible();
    const keyBounds = (await letter(page, 'Å').boundingBox())!;
    expect(keyBounds.width).toBeGreaterThanOrEqual(44);
    expect(keyBounds.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await page.screenshot({ path: testInfo.outputPath('phone-round.png') });
    await letter(page, 'T').tap();
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '50');
    await letter(page, 'T').tap({ force: true });
    await expect.poll(tones).toHaveLength(1);
    for (const key of 'ÅÄÖBCDEF') await letter(page, key).tap();
    await expect(letter(page, 'Å')).toHaveText('Å×');
    const popup = page.getByRole('dialog');
    expect(await popup.isVisible()).toBe(true);
    await expect(popup).toContainText('Boop!');
    await expect(popup).toContainText('KATT');
    await expect(popup.getByText('Dina bokstäver')).toBeVisible();
    await expect(popup.locator('[data-revealed=true]')).toHaveText(['T', 'T']);
    await expect.poll(tones).toHaveLength(9);
    const [bleep, firstBonk] = await tones();
    expect(bleep).toEqual({ wave: 'square', pitch: 520, finish: 955 });
    expect(firstBonk).toEqual({ wave: 'sine', pitch: 210, finish: 90 });
    await expectPatrolAtEnd(page);
    await expect(page.locator('.energon-patrol')).toHaveCSS('transition-duration', '0s');
    await page.screenshot({ path: testInfo.outputPath('phone-loss.png') });
    await page.getByRole('button', { name: 'Försök igen' }).tap();
    await expect(page.getByText('Ledtråd: Ett djur som jamar.')).toBeVisible();
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '0');
    for (const key of 'TAK') await letter(page, key).tap();
    expect(await popup.isVisible()).toBe(true);
    await expect(popup).toContainText('Skeppet lyfte!');
    await expect(popup).toContainText('KATT');
    await expect(page.locator('#energon-fuel')).toHaveAttribute('aria-valuenow', '100');
    await page.screenshot({ path: testInfo.outputPath('phone-win.png') });
    await page.reload();
    await openRescue(page, 'sv-SE', 'Lätt', 'Lyra');
    await expect(page.getByText(/Ledtråd:/)).toBeVisible();
    await expect(page.getByText('Ledtråd: Ett djur som jamar.')).toHaveCount(0);
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).seen, storageKey)).toHaveLength(1);
    expect(failures).toEqual([]);
  });

  test('mute silences accepted guesses, survives reload and can be turned off', async ({ page }) => {
    const tones = await observeTones(page);
    await page.goto(pagesURL());
    await leaveOneWord(page, 'sv-SE', 'easy', 'KATT');
    await openRescue(page, 'sv-SE', 'Lätt', 'Lyra');
    const sound = page.getByRole('button', { name: 'Ljud', exact: true });
    await expect(sound).toHaveText('Ljud på');
    await sound.tap();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await letter(page, 'T').tap();
    await swedishKey(page, 'å');
    await expect(letter(page, 'T')).toHaveText('T✓');
    await expect(letter(page, 'Å')).toHaveText('Å×');
    expect(await tones()).toHaveLength(0);
    await page.reload();
    await leaveOneWord(page, 'sv-SE', 'easy', 'KATT');
    await openRescue(page, 'sv-SE', 'Lätt', 'Lyra');
    await expect(sound).toHaveText('Ljud av');
    await sound.tap();
    await swedishKey(page, 'ä');
    await swedishKey(page, 'ä');
    await page.keyboard.press('ArrowDown');
    await expect(letter(page, 'Ä')).toHaveText('Ä×');
    await expect.poll(tones).toHaveLength(1);
    await letter(page, 'K').click();
    await expect.poll(tones).toHaveLength(2);
    expect((await tones()).map(tone => tone.wave)).toEqual(['sine', 'square']);
  });

  test('a narrow very difficult phrase displays all word boundaries without breaking a word', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(pagesURL());
    await leaveOneWord(page, 'en-GB', 'veryDifficult', 'LINE UP, PLEASE!');
    await openRescue(page, 'en-GB', 'Very Difficult', 'Robot');
    await expect(page.getByRole('button', { name: 'Show hint' })).toBeHidden();
    await expect(page.locator('.energon-word-group')).toHaveCount(3);
    await expect(page.locator('#energon-word')).toHaveText(/,.*!/);
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuetext', '0 / 12');
    expect(await page.locator('.energon-word-group').evaluateAll(words =>
      words.map(word => ({
        slots: word.children.length,
        rows: new Set([...word.children].map(slot => slot.getBoundingClientRect().top)).size,
      })),
    )).toEqual([{ slots: 4, rows: 1 }, { slots: 3, rows: 1 }, { slots: 7, rows: 1 }]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });

  test('a long Swedish phrase and its result stay within a narrow phone', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const failures = loadErrors(page);
    await page.goto(pagesURL());
    await leaveOneWord(page, 'sv-SE', 'veryDifficult', 'REGNET SMATTRAR MOT TAKET');
    await openRescue(page, 'sv-SE', 'Mycket svår', 'Robot');
    await page.evaluate(() => {
      Object.defineProperty(window, 'AudioContext', { get() { throw new Error('Audio unavailable'); } });
    });
    const word = page.locator('#energon-word');
    const groups = await word.locator('.energon-word-group').evaluateAll(words =>
      words.map(word => ({
        y: word.getBoundingClientRect().top,
        rows: new Set([...word.children].map(slot => slot.getBoundingClientRect().top)).size,
      })),
    );
    expect(groups.every(group => group.rows === 1)).toBe(true);
    expect(new Set(groups.map(group => group.y)).size).toBeGreaterThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.screenshot({ path: testInfo.outputPath('narrow-phrase.png'), fullPage: true });
    for (const key of 'RMBCDFHI') await page.keyboard.press(key);
    await page.keyboard.press('J');
    const popup = page.getByRole('dialog');
    await expect(popup).toContainText('REGNET SMATTRAR MOT TAKET');
    await expect(popup.locator('.energon-word-group')).toHaveCount(4);
    await expect(popup.locator('[data-revealed=true]')).toHaveText(['R', 'M', 'R', 'R', 'M']);
    expect(await popup.evaluate(dialog => dialog.scrollWidth)).toBeLessThanOrEqual((await popup.boundingBox())!.width);
    expect(failures).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('narrow-phrase-result.png') });
  });
});
