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
  if (!pathname.startsWith(pagesBase) || (file && file !== 'sw.js' && file !== `assets/${basename(file)}`)) {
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

async function chooseSettings(page: Page, language: string, difficulty: string, hero: string) {
  await page.locator(`#welcome [lang="${language}"]`).click();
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

test('desktop plays the maze and both Rescue outcomes with the same settings on Pages', async ({ page }, testInfo) => {
  const failures = loadErrors(page);
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto(pagesURL());
  await leaveOneWord(page, 'en-GB', 'normal', 'APPLE');
  await chooseSettings(page, 'en-GB', 'Normal', 'Nova');
  await expect(page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
  await expect(page.locator('#choices canvas')).toHaveCount(2);
  await page.screenshot({ path: testInfo.outputPath('desktop-picker.png') });
  await page.getByRole('button', { name: 'Maze', exact: true }).click();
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
  for (const key of 'BCDFGH') await page.keyboard.press(key);
  await expect(page.locator('#energon-result')).toHaveText(/Boop!.*APPLE/);
  await expect(page.locator('#energon-result')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
  await expect(page.locator('#energon-word [data-revealed=true]')).toHaveCount(5);
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '0');
  await expectPatrolAtEnd(page);
  await page.screenshot({ path: testInfo.outputPath('desktop-loss.png') });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Show hint' })).toBeVisible();
  await page.keyboard.press('p');
  await expect(letter(page, 'P')).toHaveText('P✓');
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '40');
  for (const key of 'ALE') await page.keyboard.press(key);
  await expect(page.locator('#energon-result')).toHaveText(/Liftoff!.*APPLE/);
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
  await page.screenshot({ path: testInfo.outputPath('desktop-win.png') });
  await page.getByRole('button', { name: 'Next word' }).click();
  await page.getByRole('button', { name: 'Show hint' }).click();
  await expect(page.getByText(/Hint:/)).toBeVisible();
  await expect(page.getByText(/Hint: A crisp fruit/)).toHaveCount(0);
  await expect(page).toHaveURL(pagesURL());
  expect(failures).toEqual([]);
});

test.describe('narrow touchscreen', () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true });

  test('Swedish touch play shows a boop, retries KATT, launches, and remembers words on reload', async ({ page }, testInfo) => {
    const failures = loadErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(pagesURL());
    const storageKey = await leaveOneWord(page, 'sv-SE', 'easy', 'KATT');
    await chooseSettings(page, 'sv-SE', 'Lätt', 'Lyra');
    await expect(page.getByRole('button', { name: 'Labyrint' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Välj ett spel' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('phone-picker.png') });
    await page.getByRole('button', { name: 'Energonräddningen' }).tap();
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
    for (const key of 'ÅÄÖBCDEF') await letter(page, key).tap();
    await expect(letter(page, 'Å')).toHaveText('Å×');
    await expect(page.locator('#energon-result')).toHaveText(/Boop!.*KATT/);
    await expectPatrolAtEnd(page);
    await expect(page.locator('.energon-patrol')).toHaveCSS('transition-duration', '0s');
    await page.screenshot({ path: testInfo.outputPath('phone-loss.png') });
    await page.getByRole('button', { name: 'Försök igen' }).tap();
    await expect(page.getByText('Ledtråd: Ett djur som jamar.')).toBeVisible();
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '0');
    for (const key of 'TAK') await letter(page, key).tap();
    await expect(page.locator('#energon-result')).toHaveText(/Skeppet lyfte!.*KATT/);
    await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
    await page.screenshot({ path: testInfo.outputPath('phone-win.png') });
    await page.reload();
    await chooseSettings(page, 'sv-SE', 'Lätt', 'Lyra');
    await page.getByRole('button', { name: 'Energonräddningen' }).tap();
    await expect(page.getByText(/Ledtråd:/)).toBeVisible();
    await expect(page.getByText('Ledtråd: Ett djur som jamar.')).toHaveCount(0);
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).seen, storageKey)).toHaveLength(1);
    expect(failures).toEqual([]);
  });

  test('a narrow very difficult phrase displays all word boundaries without breaking a word', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(pagesURL());
    await leaveOneWord(page, 'en-GB', 'veryDifficult', 'LINE UP, PLEASE!');
    await chooseSettings(page, 'en-GB', 'Very Difficult', 'Robot');
    await page.getByRole('button', { name: 'Energon Rescue' }).tap();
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
});
