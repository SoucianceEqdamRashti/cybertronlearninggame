import { expect, test, type Page } from '@playwright/test';

async function openPetRescue(page: Page, swedish = false, difficulty = swedish ? 'Lätt' : 'Easy') {
  await page.goto('/');
  await page.getByRole('button', { name: swedish ? 'Svenska' : 'English', exact: true }).click();
  await expect(page.locator('#choices canvas')).toHaveCount(5);
  for (const game of ['maze', 'energon', 'pet', 'cafe', 'lost-world']) {
    await expect(page.locator(`#choices [data-game="${game}"] canvas`)).toBeVisible();
  }
  await page.getByRole('button', { name: swedish ? 'Robotdjursräddningen' : 'Robot Pet Rescue', exact: true }).click();
  await page.getByRole('button', { name: difficulty, exact: true }).click();
  await page.getByRole('button', { name: 'Nova', exact: true }).click();
  await expect(page.locator('.pet-hero canvas')).toHaveAttribute('data-avatar', 'nova');
}

function cell(page: Page, x: number, y: number) {
  return page.locator(`#pet-grid [data-cell="${x},${y}"]`);
}

function piece(page: Page, index: number, swedish = false) {
  return page.getByRole('button', { name: `${swedish ? 'Bit' : 'Piece'} ${index}`, exact: true });
}

async function desktopFit(page: Page, width: number, height: number) {
  const layout = (await page.locator('.pet-layout').boundingBox())!;
  const grid = (await page.locator('#pet-grid').boundingBox())!;
  const tray = (await page.locator('.pet-controls').boundingBox())!;
  expect(layout.width).toBeGreaterThanOrEqual(0.75 * width);
  expect(Math.abs(grid.width / grid.height - 1.5)).toBeLessThan(0.02);
  expect(tray.width).toBeLessThan(grid.width / 2);
  expect(tray.x).toBeGreaterThanOrEqual(grid.x + grid.width);
  expect(Math.max(grid.y + grid.height, tray.y + tray.height)).toBeLessThanOrEqual(height);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
}

test('Edge desktop builds all three bridges, resizes mid-round, and keeps both older games reachable', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when?: number) {
      start.call(this, when);
      if (this.type === 'triangle') document.documentElement.dataset.purr = 'played';
    };
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await openPetRescue(page);
  await desktopFit(page, 1366, 768);
  await expect(piece(page, 1)).toHaveAttribute('data-tutorial', '');
  await expect(cell(page, 1, 1)).toHaveAttribute('data-tutorial', '');
  await expect(cell(page, 1, 1)).toHaveText('✓');
  await page.screenshot({ path: testInfo.outputPath('pet-1366x768.png') });

  await page.getByRole('button', { name: 'Go!', exact: true }).click();
  await expect(cell(page, 0, 1)).toHaveText('!');
  await expect(page.getByRole('status').filter({ hasText: 'The path stops here.' })).toBeVisible();
  await piece(page, 1).click();
  await cell(page, 1, 1).click();
  const placed = page.locator('#pet-grid [data-placed]');
  await expect(placed).toHaveCount(2);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await desktopFit(page, 1920, 1080);
  await expect(placed).toHaveCount(2);
  await page.screenshot({ path: testInfo.outputPath('pet-1920x1080.png') });
  await piece(page, 2).click();
  await cell(page, 2, 1).hover();
  await expect(cell(page, 2, 1)).toHaveText('×');
  await cell(page, 2, 1).click();
  await expect(page.getByText('That piece needs a clear spot.')).toBeVisible();
  await expect(placed).toHaveCount(2);
  await cell(page, 3, 1).click();
  await page.getByRole('button', { name: /Undo/ }).click();
  await expect(placed).toHaveCount(2);
  await cell(page, 3, 1).click();
  await page.getByRole('button', { name: 'Go!', exact: true }).click();
  await expect(page.locator('#pet-rescue')).toHaveAttribute('data-phase', 'crossing');
  await expect(page.getByRole('button', { name: 'Next rescue' })).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-purr', 'played');
  const pet = (await page.locator('.pet-kitten').boundingBox())!;
  const hero = (await page.locator('.pet-hero').boundingBox())!;
  expect(pet.x + pet.width / 2).toBeLessThan(hero.x + hero.width / 2);

  await page.getByRole('button', { name: 'Next rescue' }).click();
  await expect(page.getByRole('heading', { name: 'The corner' })).toBeVisible();
  await piece(page, 1).click();
  await cell(page, 1, 0).click();
  await piece(page, 2).click();
  await page.getByRole('button', { name: /Rotate/ }).click();
  await cell(page, 2, 1).hover();
  await expect(cell(page, 2, 2)).toHaveText('✓');
  await cell(page, 2, 1).click();
  await piece(page, 3).click();
  await cell(page, 3, 2).click();
  await page.getByRole('button', { name: 'Go!', exact: true }).click();
  await page.getByRole('button', { name: 'Next rescue' }).click();
  await expect(page.getByRole('heading', { name: 'Rooftop garden' })).toBeVisible();

  await page.setViewportSize({ width: 2560, height: 1440 });
  await desktopFit(page, 2560, 1440);
  await piece(page, 1).click();
  await page.getByRole('button', { name: /Rotate/ }).click();
  await cell(page, 1, 0).click();
  await piece(page, 2).click();
  await page.getByRole('button', { name: /Rotate/ }).click();
  await page.getByRole('button', { name: /Rotate/ }).click();
  await cell(page, 3, 0).click();
  await page.screenshot({ path: testInfo.outputPath('pet-2560x1440.png') });
  await page.getByRole('button', { name: 'Go!', exact: true }).click();
  await expect(page.getByText('Safe and sound!')).toBeVisible();
  await page.getByRole('button', { name: 'Next rescue' }).click();
  await expect(page.getByRole('heading', { name: 'Rescue 4 of 13' })).toBeVisible();
  await expect(page.locator('#pet-grid [data-placed]')).toHaveCount(0);
  await piece(page, 1).click();
  await cell(page, 1, 1).click();
  await piece(page, 2).click();
  await cell(page, 3, 1).click();
  await page.getByRole('button', { name: 'Go!', exact: true }).click();
  await page.getByRole('button', { name: 'Next rescue' }).click();
  await expect(page.getByRole('heading', { name: 'Rescue 5 of 13' })).toBeVisible();

  await page.locator('#pet-back').click();
  await page.getByRole('button', { name: 'Energon Rescue', exact: true }).click();
  await expect(page.getByRole('meter')).toBeVisible();
  await page.locator('#energon-back').click();
  await page.getByRole('button', { name: 'Maze', exact: true }).click();
  await page.locator('#ready').click();
  await expect(page.locator('#maze canvas')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  expect(errors).toEqual([]);
});

test('icon controls keep their Swedish names and work with the keyboard', async ({ page }) => {
  await openPetRescue(page, true);
  const rotate = page.getByRole('button', { name: 'Vrid', exact: true });
  const undo = page.getByRole('button', { name: 'Ångra', exact: true });
  for (const control of [rotate, undo]) {
    await expect(control.locator('svg')).toBeVisible();
    await expect(control).toHaveText('');
  }
  await rotate.press('Enter');
  await expect(cell(page, 1, 2)).toHaveText('✓');
  await rotate.press('Enter');
  await cell(page, 1, 1).press('Enter');
  await expect(page.locator('#pet-grid [data-placed]')).toHaveCount(2);
  await undo.press('Enter');
  await expect(page.locator('#pet-grid [data-placed]')).toHaveCount(0);
});

test.describe('360 px Swedish touch viewport', () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true });

  test('tapping either cell of a valid preview places the piece where it is shown', async ({ page }) => {
    await openPetRescue(page, true);
    await expect(cell(page, 2, 1)).toHaveText('✓');
    const marker = (await cell(page, 2, 1).locator('span').boundingBox())!;
    await page.touchscreen.tap(marker.x + marker.width / 2, marker.y + marker.height / 2);
    await expect(cell(page, 1, 1)).toHaveAttribute('data-placed', '');
    await expect(cell(page, 2, 1)).toHaveAttribute('data-placed', '');
    await expect(cell(page, 3, 1)).not.toHaveAttribute('data-placed', '');

    await piece(page, 2, true).tap();
    await cell(page, 3, 1).tap();
    await page.getByRole('button', { name: 'Ångra', exact: true }).tap();
    await expect(cell(page, 4, 1)).toHaveText('✓');
    await cell(page, 4, 1).tap();
    await expect(page.locator('#pet-grid [data-placed]')).toHaveCount(4);
    await expect(page.locator('#pet-status')).toHaveText('Biten är på plats.');
  });

  test('taps through the tutorial with reduced motion and a shared mute preference', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPetRescue(page, true);
    await expect(page.getByRole('heading', { name: 'Robotdjursräddningen' })).toBeVisible();
    const board = (await page.locator('#pet-grid').boundingBox())!;
    const tray = (await page.locator('#pet-pieces').boundingBox())!;
    expect(tray.y).toBeGreaterThan(board.y + board.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    for (const button of await page.locator('#pet-rescue button:visible').all()) {
      const { width, height } = (await button.boundingBox())!;
      expect(width).toBeGreaterThanOrEqual(44);
      expect(height).toBeGreaterThanOrEqual(44);
    }
    await page.screenshot({ path: testInfo.outputPath('pet-360.png'), fullPage: true });
    await page.getByRole('button', { name: 'Ljud', exact: true }).tap();
    await expect(page.locator('#pet-sound')).toHaveAttribute('aria-pressed', 'false');
    await piece(page, 1, true).tap();
    await cell(page, 1, 1).tap();
    await page.locator('#pet-back').tap();
    await page.getByRole('button', { name: 'Energonräddningen', exact: true }).tap();
    await expect(page.locator('#energon-sound')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('#energon-back').tap();
    await page.getByRole('button', { name: 'Robotdjursräddningen', exact: true }).tap();
    await expect(page.locator('#pet-grid [data-placed]')).toHaveCount(2);
    await piece(page, 2, true).tap();
    await cell(page, 3, 1).tap();
    await page.getByRole('button', { name: 'Kör!', exact: true }).tap();
    expect(await page.getByRole('button', { name: 'Nästa räddning' }).isVisible()).toBe(true);
    await expect(page.getByText('Tryggt framme!')).toBeVisible();
  });

  test('shows a persistent preview on touch before placing a piece in the harder corner puzzle', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPetRescue(page, true, 'Svår');
    await cell(page, 1, 1).tap();
    await piece(page, 2, true).tap();
    await cell(page, 3, 1).tap();
    await piece(page, 3, true).tap();
    await cell(page, 4, 1).tap();
    await page.getByRole('button', { name: 'Kör!', exact: true }).tap();
    await page.getByRole('button', { name: 'Nästa räddning' }).tap();
    await expect(page.getByRole('heading', { name: 'Hörnet' })).toBeVisible();
    await piece(page, 1, true).tap();
    await expect(cell(page, 1, 0)).toHaveText('✓');
    await expect(page.locator('#pet-grid [data-placed]')).toHaveCount(0);
    await cell(page, 0, 0).tap();
    const rotate = page.getByRole('button', { name: /Vrid/ });
    await rotate.tap();
    await expect(cell(page, 0, 1)).toHaveText('×');
    for (let turn = 0; turn < 3; turn++) await rotate.tap();
    await cell(page, 1, 0).tap();
    await expect(page.locator('#pet-grid [data-placed]')).toHaveCount(2);
  });
});
