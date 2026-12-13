import type { Page } from '@playwright/test';

// Exercise the original single-letter rules and timing from a pre-district save.
export async function openClassic(page: Page) {
  await page.addInitScript(() => {
    const key = 'cybertron-learning-quest.alphabet-hunt';
    if (sessionStorage.getItem('classic-seeded')) return;
    sessionStorage.setItem('classic-seeded', 'true');
    if (!localStorage.getItem(key)) localStorage[key] = JSON.stringify({
      version: 1, playStyle: 'relaxed', roundNumber: 0,
      practice: { language: 'en-GB', regularRound: 0, completedRounds: 0,
        pending: { 'en-GB': [], 'sv-SE': [] }, review: null },
      round: { player: { x: 1, y: 1 }, patrolStep: null, wrongPickups: 0, status: 'playing' },
    });
  });
  await page.goto('/');
  await continueGame(page);
}

export async function continueGame(page: Page, language = 'en-GB') {
  await page.locator(`#welcome [lang="${language}"]`).click();
  await page.locator('#continue').click();
}
