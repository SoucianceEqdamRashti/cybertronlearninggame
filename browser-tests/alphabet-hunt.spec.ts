import { expect, test, type Page } from '@playwright/test';
import { chooseHero, openSettings } from './start';

async function forceCanvas(page: Page) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: unknown[]) {
      return kind.includes('webgl') ? null : Reflect.apply(getContext, this, [kind, ...args]);
    } as typeof getContext;
  });
}

function heroLeft(page: Page) {
  return page.locator('#maze canvas').evaluate((surface: HTMLCanvasElement) => {
    const region = surface.getContext('2d')!.getImageData(32, 32, 160, 32);
    let left = region.width;
    for (let i = 0; i < region.data.length; i += 4) {
      if (region.data[i] === 0x54 && region.data[i + 1] === 0xe6 && region.data[i + 2] === 0xff) {
        left = Math.min(left, i / 4 % region.width);
      }
    }
    return left;
  });
}

for (const difficulty of ['Easy', 'Normal']) {
  test(`taps one tile, holds to move, and releases to stop on ${difficulty}`, async ({ page }) => {
    await forceCanvas(page);
    await page.clock.install();
    await page.goto('/');
    await chooseHero(page, 'en-GB', difficulty);
    await page.locator('#ready').click();
    await page.clock.runFor(40);

    const start = await heroLeft(page);
    await page.keyboard.press('ArrowRight');
    await page.clock.runFor(75);
    const during = await heroLeft(page);
    await page.clock.runFor(650);
    const afterTap = await heroLeft(page);
    expect(afterTap - start).toBe(32);
    expect(during).toBeGreaterThan(start);
    expect(during).toBeLessThan(afterTap);

    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(difficulty === 'Easy' ? 650 : 210);
    await page.keyboard.up('ArrowRight');
    await page.clock.runFor(540);
    expect(await heroLeft(page)).toBe(afterTap + 64);
    await page.clock.runFor(550);
    expect(await heroLeft(page)).toBe(afterTap + 64);
  });
}

test('rotates emoji feedback, replays a second miss and highlights the fourth', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await chooseHero(page);
  await page.locator('#ready').click();
  async function step(key: string) {
    await page.keyboard.press(key);
    await page.clock.runFor(520);
  }
  for (const key of ['ArrowDown', 'ArrowDown', ...Array(6).fill('ArrowRight')]) await step(key);
  const feedback = page.locator('#player-feedback');
  await expect(feedback).toHaveText('🤷‍♂️');
  await expect(feedback).toBeVisible();
  for (const [index, emoji] of ['🙃', '🤖', '😵‍💫'].entries()) {
    await step('ArrowLeft');
    await step('ArrowRight');
    await expect(feedback).toHaveText(emoji);
    if (index === 0) await expect(page.locator('#prompt-audio')).toHaveJSProperty('paused', false);
  }
  await expect(page.locator('#replay')).toHaveClass('clue-highlight');
  await expect(page.locator('#result')).toBeHidden();
});

test('the gear pauses, resumes, and restarts the same clue', async ({ page }) => {
  await forceCanvas(page);
  await page.clock.install();
  await page.goto('/');
  await chooseHero(page);
  await page.locator('#ready').click();
  await page.clock.runFor(40);
  const spawn = await heroLeft(page);
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(520);
  expect(await heroLeft(page)).toBe(spawn + 32);
  await openSettings(page);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('[data-direction="right"]')).toBeDisabled();
  await openSettings(page);
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  expect(await heroLeft(page)).toBe(spawn + 32);
  await openSettings(page);
  await page.getByRole('button', { name: 'Restart', exact: true }).click();
  await expect(page.locator('#brief-replay')).toHaveText('B');
  await page.clock.runFor(40);
  expect(await heroLeft(page)).toBe(spawn);
});

test('clicking the clue plays speech and ducks the music without changing its level', async ({ page }) => {
  await page.goto('/');
  await chooseHero(page);
  await page.locator('#ready').click();
  const music = page.locator('#music-audio');
  const volume = () => music.evaluate((audio: HTMLAudioElement) => audio.volume);
  await expect.poll(volume).toBe(0.35);
  await page.locator('#replay').click();
  await expect.poll(volume).toBeLessThan(0.35);
  await expect.poll(volume).toBe(0.35);
  await openSettings(page);
  await page.locator('#audio-settings-label').click();
  await page.locator('#music-volume').press('Home');
  await expect(music).toHaveJSProperty('paused', true);
  await expect(page.locator('#prompt-audio')).toHaveJSProperty('volume', 1);
});

test('the music keeps advancing through blur and a visibility change', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
  });
  await page.goto('/');
  await chooseHero(page);
  await page.locator('#ready').click();
  const music = page.locator('#music-audio');
  const time = () => music.evaluate((audio: HTMLAudioElement) => audio.currentTime);
  await expect.poll(time).toBeGreaterThan(0);
  const sessionType = await page.evaluate(() => Reflect.get(navigator, 'audioSession').type);
  expect(sessionType).toBe('playback');
  // Headless tabs stay visible. Exercise the events the game gets when a real tab backgrounds.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('blur'));
  });
  const before = await time();
  await expect.poll(time).toBeGreaterThan(before + 0.1);
  await expect(music).toHaveJSProperty('paused', false);
});

test('a valid swipe moves one tile and short, blocked or cancelled swipes leave the hero in place', async ({ browser, baseURL, browserName }) => {
  test.skip(browserName !== 'chromium', 'Native touch dispatch uses the Chromium DevTools protocol');
  const page = await browser.newPage({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  try {
    await forceCanvas(page);
    await page.clock.install();
    await page.goto('/');
    await chooseHero(page);
    await page.locator('#ready').tap();
    await page.clock.runFor(40);
    const bounds = (await page.locator('#maze canvas').boundingBox())!;
    const x = Math.round(bounds.x + bounds.width / 2);
    const y = Math.round(bounds.y + bounds.height / 2);
    const touch = await page.context().newCDPSession(page);
    async function swipe(dx: number, dy: number, cancel = false) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy }] });
      await touch.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
      await page.clock.runFor(540);
    }
    const start = await heroLeft(page);
    await swipe(55, 0, true);
    await swipe(8, 0);
    await swipe(0, -55);
    expect(await heroLeft(page)).toBe(start);
    await swipe(55, 0);
    expect(await heroLeft(page)).toBe(start + 32);
  } finally {
    await page.close();
  }
});

test('can replay after the first audio request fails', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chromium exercises media request interception');
  await page.route('**/assets/en-gb-b-*.wav', route => route.abort(), { times: 1 });
  await page.goto('/');
  await chooseHero(page);
  await expect(page.locator('#audio-status')).toContainText('couldn’t be played');
  await page.locator('#ready').click();
  await page.locator('#replay').click();
  await expect.poll(() => page.locator('#prompt-audio').evaluate((clip: HTMLAudioElement) => clip.currentTime)).toBeGreaterThan(0);
});
