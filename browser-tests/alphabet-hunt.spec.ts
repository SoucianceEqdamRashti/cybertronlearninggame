import { expect, test } from '@playwright/test';

test('completes the seeded maze with keyboard and starts a fresh round', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#maze canvas')).toBeVisible();
  await expect(page.locator('#objective')).toHaveText('Find the energy cube marked B.');

  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  for (let step = 0; step < 10; step += 1) {
    await page.keyboard.press('ArrowRight');
  }
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');

  await expect(page.getByText('Market powered!')).toBeVisible();
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.getByText('Market powered!')).toBeHidden();
  await expect(page.locator('#status')).toContainText('direction buttons');
  expect(errors).toEqual([]);
});

test('completes the round using touch direction buttons on a phone viewport', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  try {
    await page.goto('/');
    await expect(page.locator('#maze canvas')).toBeVisible();
    const down = page.getByRole('button', { name: 'Move down' });
    const right = page.getByRole('button', { name: 'Move right' });
    const up = page.getByRole('button', { name: 'Move up' });
    await down.tap();
    await down.tap();
    for (let step = 0; step < 10; step += 1) {
      await right.tap();
    }
    await up.tap();
    await up.tap();
    await expect(page.getByText('Market powered!')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  } finally {
    await page.close();
  }
});

test('switches the written and spoken prompt together and replays the selected language', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#maze canvas')).toBeVisible();
  const clip = page.locator('#prompt-audio');

  const english = page.waitForResponse(/\/en-gb-b(?:-[^/]+)?\.wav$/);
  await page.getByRole('button', { name: 'Hear the letter' }).click();
  expect((await english).ok()).toBe(true);
  await expect.poll(() => clip.evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);

  await page.getByRole('combobox', { name: 'Language' }).selectOption('sv-SE');
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv-SE');
  await expect(page.locator('#objective')).toHaveText('Hitta energikuben med bokstaven B.');
  await expect(clip).toHaveAttribute('src', /sv-se-b(?:-[^/]+)?\.wav$/);
  const swedish = page.waitForResponse(/\/sv-se-b(?:-[^/]+)?\.wav$/);
  await page.getByRole('button', { name: 'Hör bokstaven' }).click();
  expect((await swedish).ok()).toBe(true);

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
  await page.goto('/');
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

test('can replay after the first audio request fails', async ({ page }) => {
  const prompt = /\/en-gb-b(?:-[^/]+)?\.wav$/;
  await page.route(prompt, route => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto('/');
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
