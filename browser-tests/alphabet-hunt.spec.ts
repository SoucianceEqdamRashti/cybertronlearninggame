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
  await expect(page.getByRole('status')).toContainText('direction buttons');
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
