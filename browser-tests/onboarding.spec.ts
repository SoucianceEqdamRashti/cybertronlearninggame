import { expect, test } from '@playwright/test';
import { chooseHero, openLearning, openSettings } from './start';

test('selects language, game, difficulty and character in order', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Svenska' }).click();
  await expect(page.getByRole('heading', { name: 'Välj ett spel' })).toBeVisible();
  await page.getByRole('button', { name: 'Energonräddningen', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hur svårt?' })).toBeVisible();
  await page.getByRole('button', { name: 'Normal', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Välj din hjälte' })).toBeVisible();

  for (const heading of ['Hur svårt?', 'Välj ett spel', 'Språk / Language']) {
    await page.locator('#previous').click();
    await expect(page.getByRole('heading', { name: heading })).toBeFocused();
  }
});

test('updates shared difficulty and hero from the game picker', async ({ page }) => {
  await page.goto('/');
  await chooseHero(page);
  await page.getByRole('button', { name: 'Game selection' }).click();
  await page.getByRole('button', { name: 'Change difficulty or hero' }).click();
  await page.getByRole('button', { name: 'Normal', exact: true }).click();
  await page.getByRole('button', { name: 'Nova', exact: true }).click();
  await expect(page.locator('#maze canvas')).toHaveJSProperty('width', 15 * 32);
  await page.getByRole('button', { name: 'Game selection' }).click();
  await page.getByRole('button', { name: 'Energon Rescue', exact: true }).click();
  await expect(page.locator('.energon-hero canvas')).toHaveAttribute('data-avatar', 'nova');
  await expect(page.getByText('7 misses left')).toBeVisible();
});

test('choosing a Lost World hero preserves the previous game and its difficulty menu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: 'Energon Rescue', exact: true }).click();
  await page.getByRole('button', { name: 'Normal', exact: true }).click();
  await page.getByRole('button', { name: 'Nova', exact: true }).click();
  await page.locator('#energon-back').click();
  await page.getByRole('button', { name: 'Cybertron: Lost World', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Choose your hero' })).toBeVisible();
  await page.getByRole('button', { name: 'Echo', exact: true }).click();
  await expect(page.locator('#lost-world')).toBeVisible();
  await page.locator('.lw-back').click();
  await page.getByRole('button', { name: 'Change difficulty or hero' }).click();
  await page.getByRole('button', { name: 'Easy', exact: true }).click();
  await page.getByRole('button', { name: 'Nova', exact: true }).click();
  await expect(page.locator('#energon')).toBeVisible();
});

for (const [label, columns, rows] of [
  ['Easy', 13, 9], ['Normal', 15, 11],
  ['Difficult', 17, 13], ['Very Difficult', 19, 14],
] as const) {
  test(`${label} draws its own board dimensions`, async ({ page }) => {
    await page.goto('/');
    await chooseHero(page, 'en-GB', label);
    const canvas = page.locator('#maze canvas');
    await expect(canvas).toHaveJSProperty('width', columns * 32);
    await expect(canvas).toHaveJSProperty('height', rows * 32);
    await expect(page.getByRole('button', { name: 'Ready' })).toHaveText('🚀');
  });
}

test('reloading ignores earlier saves and offers the maze from the game picker', async ({ page }) => {
  const key = 'cybertron-learning-quest.alphabet-hunt';
  const oldSave = JSON.stringify({
    version: 1, playStyle: 'relaxed', roundNumber: 0,
    practice: { language: 'sv-SE', regularRound: 0, completedRounds: 0,
      pending: { 'en-GB': [], 'sv-SE': [] }, review: null },
    round: { player: { x: 2, y: 1 }, patrolStep: null, wrongPickups: 0, status: 'playing' },
  });
  await page.goto('/');
  await page.evaluate(({ key, oldSave }) => localStorage.setItem(key, oldSave), { key, oldSave });
  await page.reload();
  await chooseHero(page, 'sv-SE', 'Lätt', 'Nova');
  await page.locator('#ready').click();
  await openSettings(page);
  await page.locator('#audio-settings-label').click();
  await page.locator('#music-volume').press('Home');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Språk / Language' })).toBeVisible();
  await page.locator('#welcome [lang="sv-SE"]').click();
  await expect(page.getByRole('button', { name: 'Fortsätt' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Välj ett spel' })).toBeVisible();
  await page.getByRole('button', { name: 'Labyrint', exact: true }).click();
  await page.getByRole('button', { name: 'Lätt', exact: true }).click();
  await page.getByRole('button', { name: 'Nova', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Spela!' })).toHaveText('🚀');
  await expect(page.locator('#brief-replay')).toHaveText('B');
  await expect(page.locator('#music-volume')).toHaveValue('35');
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe(oldSave);
});

test('the mobile play area fits a clue, the maze and centered arrows', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await chooseHero(page);
  await page.locator('#ready').click();
  const clue = (await page.locator('#replay').boundingBox())!;
  const board = (await page.locator('.board').boundingBox())!;
  const arrows = (await page.locator('#directions').boundingBox())!;
  expect(clue.x).toBeLessThan(30);
  expect(clue.y + clue.height).toBeLessThan(board.y);
  expect(arrows.y).toBeGreaterThan(board.y + board.height);
  expect(arrows.y + arrows.height).toBeLessThan(640);
  expect(arrows.x + arrows.width / 2).toBeCloseTo(180, 0);
  expect((await page.getByRole('button', { name: 'Move right' }).boundingBox())!.height).toBeGreaterThanOrEqual(56);
  await expect(page.getByRole('button', { name: 'Restart' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeHidden();
  await openSettings(page);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeHidden();
});

test('cancels a learning change after movement and returns to the game picker from the header', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await chooseHero(page);
  await page.locator('#ready').click();
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(525);
  await openLearning(page);
  await page.getByRole('radio', { name: /Number Mission/ }).check();
  await page.locator('#start-level').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: /Back/ }).click();
  await expect(page.locator('#replay')).toHaveText('B');
  await page.locator('#home').click();
  await expect(page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
});
