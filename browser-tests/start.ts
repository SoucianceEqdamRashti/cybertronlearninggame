import { expect, type Page } from '@playwright/test';

export async function chooseHero(page: Page, language = 'en-GB', difficulty = language === 'en-GB' ? 'Easy' : 'Lätt', hero = 'Robot') {
  await page.locator(`#welcome [lang="${language}"]`).click();
  await page.getByRole('button', { name: language === 'sv-SE' ? 'Labyrint' : 'Maze', exact: true }).click();
  await page.getByRole('button', { name: difficulty, exact: true }).click();
  await page.getByRole('button', { name: hero, exact: true }).click();
  await expect(page.locator('#ready')).toBeVisible();
}

export async function openGame(page: Page, language = 'en-GB') {
  await page.goto('/');
  await chooseHero(page, language);
  await page.locator('#ready').click();
}

export async function openSettings(page: Page) {
  if (await page.locator('#settings').getAttribute('open') === null) await page.locator('#settings-label').click();
}

export async function openLearning(page: Page) {
  await openSettings(page);
  if (await page.locator('#game-menu').getAttribute('open') === null) await page.locator('#game-menu-label').click();
}

export async function chooseLesson(page: Page, mode: RegExp, level?: string) {
  await openLearning(page);
  await page.getByRole('radio', { name: mode }).check();
  if (level) await page.getByRole('combobox', { name: /Learning level|Lärandenivå/ }).selectOption(level);
  await page.locator('#start-level').click();
  await page.locator('#ready').click();
}
