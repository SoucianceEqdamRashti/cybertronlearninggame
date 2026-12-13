import { openClassic } from './start';
import { expect, test } from '@playwright/test';

for (const { name, width, height, language } of [
  { name: 'desktop', width: 1100, height: 900, language: 'en-GB' },
  { name: 'phone', width: 360, height: 740, language: 'sv-SE' },
]) {
  test(`matches the ${name} campaign menu and board`, async ({ page }) => {
    test.skip(process.platform !== 'win32' || process.env.PLAYWRIGHT_CHANNEL !== 'msedge', 'Visual baselines use Edge on Windows');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await openClassic(page);
    await expect(page.locator('#maze canvas')).toBeVisible();
    await page.locator('#language').selectOption(language);
    if (await page.locator('#game-menu').getAttribute('open') === null) await page.locator('#game-menu summary').click();
    // Classic saves predate the system motion preference.
    await page.locator('#game-options input[type=checkbox]').check();
    await page.locator('.control-panel').evaluate(panel => panel.scrollTop = 0);
    // The test context blocks service workers. Offline status is verified separately.
    await expect(page.locator('#game-menu')).toHaveScreenshot(`menu-${name}.png`, {
      mask: [page.locator('#offline-status')], maskColor: '#211a37',
    });
    if (name === 'desktop') await page.getByRole('combobox', { name: 'Character', exact: true }).selectOption('echo');
    await page.getByRole('radio', { name: language === 'en-GB' ? /Word Builder/ : /Ordbygge/ }).check();
    await page.locator('#start-level').click();
    await expect(page.locator('#lesson-visual img')).toBeVisible();
    await expect(page.locator('.board')).toHaveScreenshot(`maze-${name}.png`);
    await expect(page.locator('.mission')).toHaveScreenshot(`word-clue-${name}.png`);
    await page.locator('#game-menu summary').click();
    await page.getByRole('radio', { name: language === 'en-GB' ? /Number Mission/ : /Taluppdrag/ }).check();
    await page.locator('#start-level').click();
    await expect(page.locator('#lesson-visual i')).toHaveCount(1);
    await expect(page.locator('.mission')).toHaveScreenshot(`number-clue-${name}.png`);
  });
}
