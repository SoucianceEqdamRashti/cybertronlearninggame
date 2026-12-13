import { openClassic, continueGame } from './start';
import { expect, test, type Locator, type Page } from '@playwright/test';

const relaxedStepMs = 340;
const arcadeStepMs = 160;

async function openTimedGame(page: Page) {
  await page.clock.install();
  await openClassic(page);
  await expect(page.locator('#maze canvas')).toBeVisible();
  const chooser = page.locator('#game-menu[open] summary');
  if (await chooser.isVisible()) await chooser.click();
}

async function keyStep(page: Page, key: string, interval = relaxedStepMs) {
  await page.keyboard.press(key);
  await page.clock.runFor(interval);
}

test('completes the seeded maze with keyboard and starts a fresh round', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openTimedGame(page);
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked B.');

  await keyStep(page, 'ArrowUp');
  await keyStep(page, 'ArrowDown');
  await keyStep(page, 'ArrowDown');
  for (let step = 0; step < 10; step += 1) {
    await keyStep(page, 'ArrowRight');
  }
  await keyStep(page, 'ArrowUp');
  await keyStep(page, 'ArrowUp');

  await expect(page.getByText('Market powered!')).toBeVisible();
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.getByText('Market powered!')).toBeHidden();
  await expect(page.locator('#status')).toContainText('direction buttons');
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked C.');
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /en-gb-c(?:-[^/]+)?\.wav$/);
  await expect.poll(() => page.locator('#prompt-audio').evaluate(
    (audio: HTMLAudioElement) => audio.currentTime,
  )).toBeGreaterThan(0);

  await keyStep(page, 'ArrowDown');
  await keyStep(page, 'ArrowDown');
  for (let step = 0; step < 6; step += 1) {
    await keyStep(page, 'ArrowRight');
  }
  await expect(page.getByText('Market powered!')).toBeVisible();
  expect(errors).toEqual([]);
});

test('completes the round using touch direction buttons on a phone viewport', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  try {
    await openTimedGame(page);
    const down = page.getByRole('button', { name: 'Move down' });
    const right = page.getByRole('button', { name: 'Move right' });
    const up = page.getByRole('button', { name: 'Move up' });
    const tapStep = async (button: Locator) => {
      await button.tap();
      await page.clock.runFor(relaxedStepMs);
    };
    await tapStep(down);
    await tapStep(down);
    for (let step = 0; step < 10; step += 1) {
      await tapStep(right);
    }
    await tapStep(up);
    await tapStep(up);
    await expect(page.getByText('Market powered!')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  } finally {
    await page.close();
  }
});

test('completes a phone round with paced swipes and ignores short, canceled, and blocked gestures', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'Native touch dispatch uses the Chromium DevTools protocol');
  const page = await browser.newPage({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  try {
    await openTimedGame(page);
    const canvas = page.locator('#maze canvas');
    await expect(canvas).toBeVisible();
    await canvas.scrollIntoViewIfNeeded();
    const bounds = (await canvas.boundingBox())!;
    const x = Math.round(bounds.x + bounds.width / 2);
    const y = Math.round(bounds.y + bounds.height / 2);
    const scrollY = await page.evaluate(() => window.scrollY);
    const touch = await page.context().newCDPSession(page);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
    const dispatchSwipe = async (dx: number, dy: number, canceled = false) => {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy }] });
      await touch.send('Input.dispatchTouchEvent', { type: canceled ? 'touchCancel' : 'touchEnd', touchPoints: [] });
    };
    const swipe = async (dx: number, dy: number, canceled = false) => {
      await dispatchSwipe(dx, dy, canceled);
      await page.clock.runFor(relaxedStepMs);
    };

    await swipe(55, 0, true);
    await swipe(8, 0);
    await swipe(0, -55);
    await swipe(0, 55);
    await swipe(0, 55);
    for (let step = 0; step < 5; step += 1) await swipe(55, 0);
    await swipe(0, -55);
    await swipe(0, -55);
    const completion = page.getByText('Market powered!');
    await expect(completion).toBeHidden();

    await swipe(-55, 0);
    await dispatchSwipe(55, 0);
    await dispatchSwipe(55, 0);
    const status = page.locator('#status');
    await page.clock.runFor(460);
    await expect(status).not.toContainText('Try another cube');
    await page.clock.runFor(190);
    await expect(status).toHaveText('Try another cube. Look for B!');
    await page.clock.runFor(relaxedStepMs);
    for (let step = 0; step < 4; step += 1) await swipe(55, 0);
    for (let step = 0; step < 4; step += 1) await swipe(-55, 0);
    await swipe(0, -55);
    await swipe(0, -55);
    await expect(completion).toBeHidden();
    for (let step = 0; step < 4; step += 1) await swipe(55, 0);

    await expect(completion).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  } finally {
    await page.close();
  }
});

test('allows pinch zoom on the maze in a phone viewport', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'Native touch dispatch uses the Chromium DevTools protocol');
  const page = await browser.newPage({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  try {
    await openClassic(page);
    const canvas = page.locator('#maze canvas');
    await expect(canvas).toBeVisible();
    await canvas.scrollIntoViewIfNeeded();
    const bounds = (await canvas.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const center = { x: Math.round(bounds.x + bounds.width / 2), y: Math.round(bounds.y + bounds.height / 2) };
    const fingers = (offset: number) => [
      { x: center.x - offset, y: center.y, id: 1 },
      { x: center.x + offset, y: center.y, id: 2 },
    ];
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(28) });
    for (const offset of [38, 48, 62, 80]) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(offset) });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => page.evaluate(() => window.visualViewport?.scale ?? 1)).toBeGreaterThan(1);
  } finally {
    await page.close();
  }
});

test('switches the written and spoken prompt together and replays the selected language', async ({ page }) => {
  await openClassic(page);
  await expect(page.locator('#maze canvas')).toBeVisible();
  const clip = page.locator('#prompt-audio');

  await page.getByRole('button', { name: 'Hear the letter' }).click();
  await expect(clip).toHaveAttribute('src', /en-gb-b(?:-[^/]+)?\.wav$/);
  await expect.poll(() => clip.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);

  await page.getByRole('combobox', { name: 'Language' }).selectOption('sv-SE');
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv-SE');
  const playStyle = page.getByRole('combobox', { name: 'Spelstil' });
  await expect(playStyle.getByRole('option', { name: 'Lugnt' })).toBeAttached();
  await expect(playStyle.getByRole('option', { name: 'Arkad' })).toBeAttached();
  await expect(page.locator('#objective')).toHaveText('Hitta energikuben med bokstaven B.');
  await expect(clip).toHaveAttribute('src', /sv-se-b(?:-[^/]+)?\.wav$/);
  await page.getByRole('button', { name: 'Hör bokstaven' }).click();

  await expect.poll(() => clip.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);
  const replay = clip.evaluate((audio: HTMLAudioElement) =>
    new Promise<number>(resolve => {
      audio.addEventListener('playing', () => resolve(audio.currentTime), { once: true });
    }),
  );
  await page.getByRole('button', { name: 'Hör bokstaven' }).click();
  expect(await replay).toBeLessThan(0.9);
  await expect(clip).toHaveAttribute('src', /sv-se-b(?:-[^/]+)?\.wav$/);
  await expect(page.locator('#objective')).toHaveText('Hitta energikuben med bokstaven B.');
});

test('only switches language mid-round after the player confirms a restart', async ({ page }) => {
  await openClassic(page);
  await expect(page.locator('#maze canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Move right' }).click();
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('combobox', { name: 'Language' }).selectOption('sv-SE');
  await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en-GB');
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked B.');

  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('combobox', { name: 'Language' }).selectOption('sv-SE');
  await expect(page.locator('#objective')).toHaveText('Hitta energikuben med bokstaven B.');
});

test('plays the wrong-pickup sound and gives the second miss to the spoken clue', async ({ page }) => {
  await openTimedGame(page);
  const sound = page.locator('#wrong-pickup-audio');
  const prompt = page.locator('#prompt-audio');
  const status = page.locator('#status');

  await expect(sound).toBeAttached();
  await prompt.evaluate((audio: HTMLAudioElement) => { audio.loop = true; });
  await sound.evaluate(audio => {
    audio.dataset.plays = '0';
    audio.addEventListener('playing', () => {
      audio.dataset.plays = String(Number(audio.dataset.plays) + 1);
    });
  });

  await reachFirstWrongCube(page);
  await expect(status).toHaveText('Try another cube. Look for B!');
  await expect(sound).toHaveAttribute('data-plays', '1');
  await expect(prompt).toHaveJSProperty('paused', true);

  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await expect.poll(() => prompt.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);
  await expect(sound).toHaveJSProperty('paused', true);
  await expect(sound).toHaveAttribute('data-plays', '1');

  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await expect(prompt).toHaveJSProperty('paused', false);
  await expect(sound).toHaveJSProperty('paused', true);
  await expect(sound).toHaveAttribute('data-plays', '1');
});

test('keeps written feedback when the effect fails and retries it on a later miss', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit media requests bypass Playwright route interception on this runner');
  const soundUrl = /\/wrong-pickup(?:-[^/]+)?\.wav$/;
  await page.route(soundUrl, route => route.fulfill({ status: 503 }), { times: 1 });
  await openTimedGame(page);
  const prompt = page.locator('#prompt-audio');
  const sound = page.locator('#wrong-pickup-audio');

  await reachFirstWrongCube(page);
  await expect.poll(() => sound.evaluate((audio: HTMLAudioElement) => Boolean(audio.error))).toBe(true);
  await expect(page.locator('#status')).toHaveText('Try another cube. Look for B!');

  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await expect(prompt).toHaveJSProperty('ended', true);

  const recovered = page.waitForResponse(soundUrl);
  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  expect((await recovered).ok()).toBe(true);
  await expect(sound).toHaveJSProperty('ended', true);
});

test('replays the second miss, highlights the fourth, and encourages further practice on the fifth', async ({ page }) => {
  await openTimedGame(page);
  const clip = page.locator('#prompt-audio');
  const objective = page.locator('#objective');
  const status = page.locator('#status');

  await reachFirstWrongCube(page);
  await expect(status).toHaveText('Try another cube. Look for B!');
  await expect(clip).toHaveJSProperty('paused', true);

  const missAgain = async () => {
    await keyStep(page, 'ArrowLeft');
    await keyStep(page, 'ArrowRight');
  };

  await missAgain();
  await expect.poll(() => clip.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);

  await missAgain();
  await expect(objective).not.toHaveClass('clue-highlight');
  await missAgain();
  await expect(status).toHaveText('Keep going! Check the highlighted clue and try again.');
  await expect(objective).toHaveClass('clue-highlight');

  await missAgain();
  await expect(status).toContainText('Keep going!');
  await expect(objective).toHaveClass('clue-highlight');
  await expect(objective).toHaveText('Find the energy cube marked B.');
  for (let step = 0; step < 4; step += 1) await keyStep(page, 'ArrowRight');
  await keyStep(page, 'ArrowUp');
  await keyStep(page, 'ArrowUp');
  await expect(page.getByText('Market powered!')).toBeVisible();
});

test('still confirms switching languages after five Relaxed misses', async ({ page }) => {
  await openTimedGame(page);
  await page.locator('#language').selectOption('sv-SE');
  await page.locator('#language').blur();
  await reachFirstWrongCube(page);
  for (let miss = 0; miss < 4; miss++) {
    await keyStep(page, 'ArrowLeft');
    await keyStep(page, 'ArrowRight');
  }
  await expect(page.locator('#status')).toHaveText('Fortsätt så! Titta på ledtråden och försök igen.');
  await page.locator('#language').selectOption('en-GB');
  await expect(page.locator('#language')).toHaveValue('sv-SE');
});

async function reachFirstWrongCube(page: Page, interval = relaxedStepMs) {
  await keyStep(page, 'ArrowDown', interval);
  await keyStep(page, 'ArrowDown', interval);
  for (let step = 0; step < 6; step += 1) await keyStep(page, 'ArrowRight', interval);
}

test('defaults to Relaxed and turns automatically at a buffered Arcade intersection', async ({ page }) => {
  await openTimedGame(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const style = page.locator('#play-style');
  await expect(style).toHaveValue('relaxed');
  await style.selectOption('arcade');
  await style.blur();
  await expect(page.locator('#maze')).toHaveAccessibleName(/patrol robot/);
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(240);
  await page.keyboard.press('ArrowDown');
  await page.clock.runFor(760);
  await page.locator('#pause').dispatchEvent('click');
  await expect(page.getByText('Progress saved on this device.')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cybertron-learning-quest.alphabet-hunt')!).round.player))
    .toEqual({ x: 5, y: 3 });
});

test('keeps missed letters through a restart and reviews them only in the original language', async ({ page }) => {
  await openTimedGame(page);
  const objective = page.locator('#objective');
  const language = page.locator('#language');

  await reachFirstWrongCube(page);
  for (let miss = 0; miss < 4; miss += 1) {
    await keyStep(page, 'ArrowLeft');
    await keyStep(page, 'ArrowRight');
  }
  await expect(page.locator('#status')).toContainText('Keep going!');

  page.once('dialog', dialog => dialog.accept());
  await language.selectOption('sv-SE');
  const nextSwedish = page.getByRole('button', { name: 'Ny omgång' });
  await nextSwedish.click();
  await expect(objective).toHaveText('Hitta energikuben med bokstaven C.');
  await nextSwedish.click();
  await expect(objective).toHaveText('Hitta energikuben med bokstaven D.');

  await language.selectOption('en-GB');
  await expect(objective).toHaveText('Find the energy cube marked B.');
  await page.getByRole('button', { name: 'New round' }).click();
  await expect(objective).toHaveText('Find the energy cube marked C.');
  await page.getByRole('button', { name: 'New round' }).click();
  await expect(objective).toHaveText('Find the energy cube marked B.');
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /en-gb-b(?:-[^/]+)?\.wav$/);
  await expect.poll(() => page.locator('#prompt-audio').evaluate(
    (audio: HTMLAudioElement) => audio.currentTime,
  )).toBeGreaterThan(0);

  for (const stroke of 'RRRRDDRRRRDDRR') await keyStep(page, stroke === 'R' ? 'ArrowRight' : 'ArrowDown');
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(objective).toHaveText('Find the energy cube marked D.');
  await page.getByRole('button', { name: 'New round' }).click();
  await expect(objective).toHaveText('Find the energy cube marked E.');
});

test('plays Å, Ä and Ö in Swedish and loads the English exercise when switching back', async ({ page }) => {
  await openTimedGame(page);
  const language = page.locator('#language');
  const clip = page.locator('#prompt-audio');
  const objective = page.locator('#objective');
  const newRound = page.getByRole('button', { name: 'Ny omgång' });
  await language.selectOption('sv-SE');

  for (let round = 0; round < 24; round += 1) {
    await newRound.click();
  }

  for (const letter of ['Å', 'Ä', 'Ö']) {
    await newRound.click();
    await expect(objective).toHaveText(`Hitta energikuben med bokstaven ${letter}.`);
    await expect.poll(() => clip.evaluate((audio: HTMLAudioElement) => {
      const path = decodeURIComponent(new URL(audio.currentSrc || audio.src).pathname);
      return audio.currentTime > 0 ? path : '';
    })).toMatch(new RegExp(`/sv-se-${letter.toLowerCase()}(?:-[^/]+)?\\.wav$`));

    if (letter === 'Å') {
      for (let step = 0; step < 4; step += 1) await keyStep(page, 'ArrowRight');
      await keyStep(page, 'ArrowDown');
      await keyStep(page, 'ArrowDown');
      await keyStep(page, 'ArrowRight');
      await keyStep(page, 'ArrowRight');
      await expect(page.getByText('Marknaden har fått ström!')).toBeVisible();
    }
  }

  await language.selectOption('en-GB');
  await expect(objective).toHaveText('Find the energy cube marked B.');
  await expect(clip).toHaveAttribute('src', /en-gb-b(?:-[^/]+)?\.wav$/);
  await expect(clip).toHaveJSProperty('paused', true);
});

for (const input of ['keyboard', 'touch']) {
  test(`continues on held ${input} input and stops after release in Relaxed`, async ({ page, browserName }) => {
    test.skip(input === 'touch' && browserName !== 'chromium', 'Native touch needs CDP');
    await openTimedGame(page);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    const touch = input === 'touch' ? await page.context().newCDPSession(page) : undefined;
    if (touch) {
      const button = page.locator('[data-direction=right]');
      await button.scrollIntoViewIfNeeded();
      const bounds = (await button.boundingBox())!;
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{x: bounds.x + 24, y: bounds.y + 24}] });
    } else await page.keyboard.down('ArrowRight');
    await page.clock.runFor(760);
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.keyboard.up('ArrowRight');
    await page.clock.runFor(500);
    await page.locator('#pause').dispatchEvent('click');
    await expect(page.getByText('Progress saved on this device.')).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cybertron-learning-quest.alphabet-hunt')!).round.player))
      .toEqual({x: 4, y: 1});
  });
}

test('reloads a paused round and restores its position, attempts, and missed letter', async ({ page }) => {
  await openTimedGame(page);
  await reachFirstWrongCube(page);
  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Progress saved on this device.')).toBeVisible();

  await page.reload();
  await continueGame(page);
  await page.locator('#pause').click();
  await expect(page.locator('#maze canvas')).toBeVisible();
  const resume = page.getByRole('button', { name: 'Resume' });
  await expect(resume).toBeVisible();
  await expect(page.getByRole('button', { name: 'Move left' })).toBeDisabled();
  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await expect(page.locator('#status')).toContainText('Round paused');
  await resume.click();

  for (let miss = 0; miss < 2; miss += 1) {
    await keyStep(page, 'ArrowLeft');
    await keyStep(page, 'ArrowRight');
  }
  await expect(page.locator('#objective')).toHaveClass('clue-highlight');
  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await expect(page.locator('#status')).toContainText('Keep going!');
  const newRound = page.getByRole('button', { name: 'New round' });
  await newRound.click();
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked C.');
  await newRound.click();
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked B.');
});

test('restores Swedish Arcade settings and waits for Resume before moving the patrol', async ({ page }) => {
  await openTimedGame(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
  await page.locator('#language').selectOption('sv-SE');
  await page.locator('#play-style').selectOption('arcade');
  await page.locator('#play-style').blur();
  await reachFirstWrongCube(page, arcadeStepMs);
  await page.getByRole('button', { name: 'Pausa' }).dispatchEvent('click');
  await expect(page.getByText('Dina framsteg har sparats på den här enheten.')).toBeVisible();

  await page.reload();
  await page.clock.runFor(1_500);
  await continueGame(page, 'sv-SE');
  await page.locator('#pause').dispatchEvent('click');
  await expect(page.locator('#language')).toHaveValue('sv-SE');
  await expect(page.locator('#play-style')).toHaveValue('arcade');
  const status = page.locator('#status');
  await expect(status).toContainText('Omgången är pausad');
  const clip = page.locator('#prompt-audio');
  await page.getByRole('button', { name: 'Hör bokstaven' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => clip.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Fortsätt' }).dispatchEvent('click');
  await page.clock.runFor(820);
  await page.locator('#pause').dispatchEvent('click');
  await expect(page.getByText('Dina framsteg har sparats på den här enheten.')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cybertron-learning-quest.alphabet-hunt')!).motion.grace))
    .toBeLessThan(600);
});

test('stale tabs cannot overwrite a completed round and reloading does not award it again', async ({ page }) => {
  await openTimedGame(page);
  const stale = await page.context().newPage();
  await stale.goto('/');
  await continueGame(stale);
  await expect(stale.locator('#maze canvas')).toBeVisible();
  await page.bringToFront();

  await keyStep(page, 'ArrowDown');
  await keyStep(page, 'ArrowDown');
  for (let step = 0; step < 10; step += 1) await keyStep(page, 'ArrowRight');
  await keyStep(page, 'ArrowUp');
  await keyStep(page, 'ArrowUp');
  await expect(page.getByText('Market powered!')).toBeVisible();
  const completedRounds = () => page.evaluate(() => {
    const raw = localStorage.getItem('cybertron-learning-quest.alphabet-hunt');
    return raw ? JSON.parse(raw).practice.completedRounds : 0;
  });
  await expect.poll(completedRounds).toBe(1);

  await stale.bringToFront();
  await stale.getByRole('button', { name: 'Pause' }).click();
  await expect(stale.getByText('Another tab saved newer progress. Reload to continue from that save.')).toBeVisible();
  await page.bringToFront();
  await page.reload();
  await continueGame(page);
  await expect(page.getByText('Market powered!')).toBeVisible();
  await expect.poll(completedRounds).toBe(1);
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked C.');
});

test('can reload a checkpoint written when the Arcade patrol first starts', async ({ page }) => {
  await openClassic(page);
  await expect(page.locator('#maze canvas')).toBeVisible();
  await page.evaluate(() => {
    // At this browser-clock value, subtracting a 650 ms deadline can round above 650.
    performance.now = () => 374.4;
  });
  await page.locator('#play-style').selectOption('arcade');
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem('cybertron-learning-quest.alphabet-hunt');
    return raw && JSON.parse(raw).motion?.enemies.length;
  })).toBe(3);

  await page.reload();
  await continueGame(page);
  await page.locator('#pause').click();
  await expect(page.locator('#play-style')).toHaveValue('arcade');
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
});

test('continues in memory and shows a notice when a save write fails', async ({ page }) => {
  await openTimedGame(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Storage quota reached', 'QuotaExceededError'); };
  });
  await reachFirstWrongCube(page);
  await expect(page.getByText('Saving is unavailable. You can still play in this tab.')).toBeVisible();
  await expect(page.locator('#status')).toHaveText('Try another cube. Look for B!');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await expect.poll(() => page.locator('#prompt-audio').evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);
});

test('keeps sound effects audible when speech is muted and restores both levels after a reload', async ({ page }) => {
  await openTimedGame(page);
  await page.getByText('Audio settings', { exact: true }).click();
  const speech = page.getByRole('slider', { name: 'Spoken clues' });
  const effects = page.getByRole('slider', { name: 'Sound effects' });
  await speech.press('Home');
  await effects.press('Home');
  for (let step = 0; step < 7; step += 1) await effects.press('ArrowRight');
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem('cybertron-learning-quest.alphabet-hunt');
    return raw && JSON.parse(raw).audio;
  })).toEqual({ speech: 0, effects: 35 });

  await page.getByRole('button', { name: 'Hear the letter' }).click();
  await expect(page.locator('#audio-status')).toContainText('Spoken clues are muted');
  await expect(page.locator('#prompt-audio')).toHaveJSProperty('paused', true);
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked B.');
  await reachFirstWrongCube(page);
  const effect = page.locator('#wrong-pickup-audio');
  await expect(effect).toHaveJSProperty('ended', true);
  await expect(effect).toHaveJSProperty('volume', 0.35);
  await effect.evaluate(audio => {
    audio.addEventListener('playing', () => { audio.dataset.playedAgain = 'true'; }, { once: true });
  });
  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await expect(effect).toHaveAttribute('data-played-again', 'true');
  await expect(page.locator('#prompt-audio')).toHaveJSProperty('paused', true);

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Progress saved on this device.')).toBeVisible();
  await page.reload();
  await continueGame(page);
  await page.getByText('Audio settings', { exact: true }).click();
  await expect(speech).toHaveValue('0');
  await expect(effects).toHaveValue('35');
});

test('mutes effects without changing spoken replay or the automatic second-miss clue', async ({ page }) => {
  await openTimedGame(page);
  await page.getByText('Audio settings', { exact: true }).click();
  await page.getByRole('slider', { name: 'Sound effects' }).press('Home');
  const speech = page.getByRole('slider', { name: 'Spoken clues' });
  await speech.press('Home');
  for (let step = 0; step < 9; step += 1) await speech.press('ArrowRight');
  await speech.blur();

  const effect = page.locator('#wrong-pickup-audio');
  const clip = page.locator('#prompt-audio');
  await effect.evaluate(audio => {
    audio.dataset.plays = '0';
    audio.addEventListener('playing', () => {
      audio.dataset.plays = String(Number(audio.dataset.plays) + 1);
    });
  });
  await reachFirstWrongCube(page);
  await expect(page.getByRole('slider', { name: 'Sound effects' })).toHaveValue('0');
  await expect(effect).toHaveAttribute('data-plays', '0');
  await expect(effect).toHaveJSProperty('paused', true);
  await keyStep(page, 'ArrowLeft');
  await keyStep(page, 'ArrowRight');
  await expect.poll(() => clip.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);
  await expect(clip).toHaveJSProperty('volume', 0.45);

  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Progress saved on this device.')).toBeVisible();
  await page.reload();
  await continueGame(page);
  await page.getByRole('button', { name: 'Hear the letter' }).click();
  await expect.poll(() => clip.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);
  await expect(clip).toHaveJSProperty('volume', 0.45);
  await expect(effect).toHaveJSProperty('volume', 0);
});

test('uses separate gain controls when the browser ignores media element volume', async ({ page }) => {
  test.skip(!await page.evaluate(() => typeof AudioContext === 'function'), 'This browser build does not expose Web Audio');
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', { get: () => 1, set: () => undefined });
    const createGain = AudioContext.prototype.createGain;
    const start = AudioBufferSourceNode.prototype.start;
    const gains: GainNode[] = [];
    let played = 0;
    AudioContext.prototype.createGain = function () {
      const gain = createGain.call(this);
      gains.push(gain);
      return gain;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      played += 1;
    };
    document.addEventListener('read-test-gain-levels', () => {
      document.documentElement.dataset.gainLevels = JSON.stringify(gains.map(gain => gain.gain.value));
      document.documentElement.dataset.played = String(played);
    });
  });
  await openTimedGame(page);
  await page.getByText('Audio settings', { exact: true }).click();
  const speech = page.getByRole('slider', { name: 'Spoken clues' });
  const effects = page.getByRole('slider', { name: 'Sound effects' });
  for (let step = 0; step < 10; step += 1) await speech.press('ArrowLeft');
  for (let step = 0; step < 15; step += 1) await effects.press('ArrowLeft');

  const bufferState = () => page.evaluate(() => {
    document.dispatchEvent(new Event('read-test-gain-levels'));
    return { levels: document.documentElement.dataset.gainLevels, played: document.documentElement.dataset.played };
  });
  await page.getByRole('button', { name: 'Hear the letter' }).click();
  await expect.poll(bufferState).toEqual({ levels: '[0.5]', played: '1' });
  await speech.press('Home');
  await speech.blur();
  await reachFirstWrongCube(page);
  await expect.poll(bufferState).toEqual({ levels: '[0,0.25]', played: '2' });
});

test('teaches movement and replay on the first round and remembers tutorial completion', async ({ page }) => {
  await openTimedGame(page);
  const tutorial = page.getByRole('region', { name: 'First round' });
  await expect(tutorial).toContainText('Move the robot');
  await keyStep(page, 'ArrowDown');
  await expect(tutorial).toContainText('Hear the letter');
  await page.getByRole('button', { name: 'Hear the letter', exact: true }).click();
  await expect(tutorial).toContainText('Find the matching cube');
  await keyStep(page, 'ArrowDown');
  for (let tile = 0; tile < 10; tile += 1) await keyStep(page, 'ArrowRight');
  await keyStep(page, 'ArrowUp');
  await keyStep(page, 'ArrowUp');
  await expect(page.getByText('Market powered!')).toBeVisible();
  await expect(tutorial).toBeHidden();
  await expect.poll(() => page.evaluate(() => {
    const raw = localStorage.getItem('cybertron-learning-quest.alphabet-hunt');
    return raw && JSON.parse(raw).tutorialComplete;
  })).toBe(true);
  await page.reload();
  await continueGame(page);
  await expect(page.getByText('Market powered!')).toBeVisible();
  await expect(tutorial).toBeHidden();
});

test('can replay after the first audio request fails', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit media requests bypass Playwright route interception on this runner');
  const prompt = /\/en-gb-b(?:-[^/]+)?\.wav$/;
  await page.route(prompt, route => route.fulfill({ status: 503 }), { times: 1 });
  await openClassic(page);
  const hear = page.getByRole('button', { name: 'Hear the letter' });

  await hear.click();
  await expect(page.locator('#audio-status')).toContainText('Try again or read the clue');
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked B.');

  const recovered = page.waitForResponse(prompt);
  await hear.click();
  expect((await recovered).ok()).toBe(true);
  await expect.poll(() => page.locator('#prompt-audio').evaluate(
    (audio: HTMLAudioElement) => audio.currentTime,
  )).toBeGreaterThan(0);
  await expect(page.locator('#audio-status')).toBeEmpty();
});

test('changes speed mid-step without jumping and remembers the selection in Swedish', async ({ page }) => {
  await openTimedGame(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const speed = page.getByLabel('Movement speed');
  await expect(speed).toHaveValue('normal');
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(160);
  await speed.selectOption('slow');
  await page.clock.runFor(200);
  await page.keyboard.up('ArrowRight');
  await page.locator('#pause').dispatchEvent('click');
  await expect(page.getByText('Progress saved on this device.')).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cybertron-learning-quest.alphabet-hunt')!));
  expect(saved.round.player.x).toBe(1);
  expect(saved.motion.elapsed).toBe(140);
  await page.reload();
  await continueGame(page);
  await expect(speed).toHaveValue('slow');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#language').selectOption('sv-SE');
  await expect(page.getByLabel('Hastighet')).toHaveValue('slow');
  await expect(page.locator('#speed option')).toHaveText(['Långsam', 'Normal', 'Snabb', 'Mycket snabb']);
});

test('all four speeds pace the Arcade player and robots together', async ({ page }) => {
  await openTimedGame(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.locator('#play-style').selectOption('arcade');
  for (const [speed, elapsed] of [['slow', 30], ['normal', 50], ['fast', 75], ['veryFast', 100]] as const) {
    await page.locator('#speed').selectOption(speed);
    await page.locator('#start-level').dispatchEvent('click');
    if (speed !== 'slow') {
      await page.locator('#change-round [value=change]').dispatchEvent('click');
      await expect(page.locator('#pause')).toHaveText('Pause');
    }
    await page.locator('#speed').blur();
    await page.keyboard.press('ArrowDown');
    await page.clock.runFor(100);
    await page.locator('#pause').dispatchEvent('click');
    await expect(page.getByText('Progress saved on this device.')).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cybertron-learning-quest.alphabet-hunt')!));
    expect(saved.speed).toBe(speed);
    expect((saved.round.player.y - 1) * 80 + saved.motion.elapsed).toBe(elapsed);
    expect(saved.motion.enemies.map((robot: { elapsed: number }) => robot.elapsed)).toEqual([elapsed, elapsed, elapsed]);
  }
});
