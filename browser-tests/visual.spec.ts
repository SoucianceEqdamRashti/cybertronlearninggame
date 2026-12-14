import { chooseLesson, openGame, openLearning } from './start';
import { expect, test } from '@playwright/test';

for (const { name, width, height, language } of [
  { name: 'desktop', width: 1100, height: 900, language: 'en-GB' },
  { name: 'phone', width: 360, height: 740, language: 'sv-SE' },
]) {
  test(`matches the ${name} campaign menu and board`, async ({ page }) => {
    test.skip(process.platform !== 'win32' || process.env.PLAYWRIGHT_CHANNEL !== 'msedge', 'Visual baselines use Edge on Windows');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await openGame(page, language);
    await expect(page.locator('#maze canvas')).toBeVisible();
    await openLearning(page);
    // The test context blocks service workers. Offline status is verified separately.
    await expect(page.locator('#game-menu')).toHaveScreenshot(`menu-${name}.png`, {
      mask: [page.locator('#offline-status')], maskColor: '#211a37',
    });
    if (name === 'desktop') await page.getByRole('combobox', { name: 'Character', exact: true }).selectOption('echo');
    await page.getByRole('radio', { name: language === 'en-GB' ? /Word Builder/ : /Ordbygge/ }).check();
    await page.locator('#start-level').click();
    await page.locator('#ready').click();
    await expect(page.locator('#replay')).toHaveText('🐱');
    await expect(page.locator('main')).toHaveScreenshot(`maze-${name}.png`);
    await expect(page.locator('.mission')).toHaveScreenshot(`word-clue-${name}.png`);
    await chooseLesson(page, language === 'en-GB' ? /Number Mission/ : /Taluppdrag/);
    await expect(page.locator('#replay .energy span')).toHaveCount(1);
    await expect(page.locator('.mission')).toHaveScreenshot(`number-clue-${name}.png`);
  });
}
