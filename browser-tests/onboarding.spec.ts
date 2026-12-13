import { expect, test } from '@playwright/test';

for (const touch of [false, true]) {
  test.describe(touch ? 'phone' : 'desktop', () => {
    test.use({ hasTouch: touch, viewport: touch ? { width: 360, height: 740 } : { width: 1280, height: 720 } });
    test('three choices to play, two to continue', async ({ page }) => {
      const language = touch ? 'sv-SE' : 'en-GB';
      const choose = async (selector: string) => {
        const button = page.locator(selector);
        await expect(button).toBeInViewport({ ratio: 1 });
        if (touch) await button.tap();
        else await button.click();
      };
      await page.goto('/');
      await expect(page.locator('main')).toBeHidden();
      await choose(`#welcome [lang="${language}"]`);
      await expect(page.locator('#choices button')).toHaveText(touch
        ? ['Lätt', 'Normal', 'Svår', 'Mycket svår'] : ['Easy', 'Normal', 'Difficult', 'Very Difficult']);
      await choose('#choices button:first-child');
      await expect(page.locator('#choices canvas')).toHaveCount(4);
      await choose('#choices button:nth-child(2)');
      await expect(page.locator('#maze canvas')).toBeVisible();
      await expect(page.locator('#objective')).toContainText(touch ? 'Hitta' : 'Find');
      await expect(page.locator('#prompt-audio')).toHaveAttribute('src', new RegExp(language.toLowerCase() + '-b-'));
      await expect(page.locator('#example .target')).toHaveText('B');
      await expect(page.locator('.right')).toBeDisabled();
      await choose('#ready');
      await choose('.right');
      await page.waitForTimeout(600);
      await choose('#pause');
      await expect(page.locator('#save-status')).toContainText(touch ? 'sparats' : 'saved');
      const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('cybertron-learning-quest.alphabet-hunt')!));
      expect(await saved()).toMatchObject({ round: { player: { x: 2 }, hunters: [] }, campaign: { avatar: 'nova', world: 'neon' } });
      await page.reload();
      await choose(`#welcome [lang="${language}"]`);
      await choose('#continue');
      await expect(page.locator('#pause')).toHaveText(touch ? 'Pausa' : 'Pause');
      await choose('#pause');
      await expect.poll(async () => (await saved()).round.player.x).toBe(2);
    });
  });
}

test('Back, spoken instructions, optional learning and a cancelled language change', async ({ page }) => {
  await page.goto('/');
  await page.locator('#welcome [lang="sv-SE"]').click();
  const audio = page.locator('#prompt-audio');
  await page.locator('#listen').click();
  await expect(audio).toHaveAttribute('src', /sv-se-difficulty/);
  await expect.poll(() => audio.evaluate((clip: HTMLAudioElement) => clip.currentTime)).toBeGreaterThan(0);
  await page.getByText('Svår', { exact: true }).click();
  await page.locator('#listen').click();
  await expect(audio).toHaveAttribute('src', /sv-se-character/);
  await page.locator('#previous').click();
  await page.locator('#previous').click();
  await page.locator('#welcome [lang="en-GB"]').click();
  await page.locator('#listen').click();
  await expect(audio).toHaveAttribute('src', /en-gb-difficulty/);
  await page.getByText('Easy', { exact: true }).click();
  await page.locator('#choices button').first().click();
  await page.locator('#ready').click();
  await page.locator('#hear-move').click();
  await expect(audio).toHaveAttribute('src', /en-gb-move/);
  await page.locator('#game-menu summary').click();
  await page.getByRole('radio', { name: /Number Mission/ }).check();
  await page.getByLabel('Learning level').selectOption('challenge');
  await page.locator('#start-level').click();
  await expect(page.locator('#objective')).toHaveText('What is 2 + 2?');
  await page.locator('#ready').click();
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(600);
  await page.locator('#home').click();
  await page.locator('#previous').click();
  await page.locator('#welcome [lang="sv-SE"]').click();
  page.once('dialog', async dialog => {
    expect(dialog.message()).toContain('byter språk');
    await dialog.dismiss();
  });
  await page.locator('#continue').click();
  await expect(page.locator('#continue')).toBeVisible();
  await page.locator('#previous').click();
  await page.locator('#welcome [lang="en-GB"]').click();
  await page.locator('#continue').click();
  await expect(page.locator('#objective')).toHaveText('What is 2 + 2?');
});

for (const [index, speed] of ['normal', 'fast', 'veryFast'].entries()) {
  test(`landscape starts ${speed} with moving enemies`, async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await page.goto('/');
    await page.locator('#welcome [lang="en-GB"]').click();
    await page.locator('#choices button').nth(index + 1).click();
    await page.locator('#choices button').first().click();
    await page.locator('#ready').click();
    const board = (await page.locator('.board').boundingBox())!;
    const controls = (await page.locator('#directions').boundingBox())!;
    expect(controls.x).toBeGreaterThanOrEqual(board.x + board.width);
    expect(controls.y).toBeLessThan(board.y + board.height);
    expect(controls.y + controls.height).toBeGreaterThan(board.y);
    expect(board.y + board.height).toBeLessThanOrEqual(360);
    await page.locator('#pause').click();
    await expect(page.locator('#save-status')).toContainText('saved');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cybertron-learning-quest.alphabet-hunt')!));
    expect(saved.speed).toBe(speed);
    expect(saved.motion.enemies).toHaveLength(3);
  });
}

test('listening hides the answer and counting shows cubes, even across a briefing reload', async ({ page }) => {
  await page.goto('/');
  await page.locator('#welcome [lang="sv-SE"]').click();
  await page.locator('#choices button').first().click();
  await page.locator('#choices button').first().click();
  await page.locator('#ready').click();
  await page.locator('#game-menu summary').click();
  await page.getByLabel('Lärandenivå').selectOption('expert');
  await page.locator('#start-level').click();
  await expect(page.locator('#example .slots')).toHaveText('');
  await expect(page.locator('#example img')).toHaveCount(0);
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /sv-se-word-cat/);
  await page.locator('#audio-settings-label').click();
  await page.locator('#speech-volume').press('Home');
  await page.locator('#replay').click();
  await expect(page.locator('#speech-volume')).toHaveValue('50');
  await expect(page.locator('#example')).not.toContainText('KATT');
  await page.locator('#game-menu summary').click();
  await page.getByRole('radio', { name: /Taluppdrag/ }).check();
  await page.getByLabel('Lärandenivå').selectOption('intro');
  await page.locator('#start-level').click();
  await expect(page.locator('#example i')).toHaveCount(1);
  await expect(page.locator('#briefing')).toContainText('Räkna kuberna');
  await page.locator('#speech-volume').press('Home');
  await page.locator('#brief-replay').click();
  await expect(page.locator('#speech-volume')).toHaveValue('50');
  await expect.poll(() => page.locator('#prompt-audio').evaluate((clip: HTMLAudioElement) => clip.currentTime)).toBeGreaterThan(0);
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /sv-se-count/);
  await page.reload();
  await page.locator('#welcome [lang="sv-SE"]').click();
  await page.locator('#continue').click();
  await expect(page.locator('#ready')).toContainText('Spela!');
  await expect(page.locator('#example i')).toHaveCount(1);
});

for (const phone of [false, true]) {
  test(`feedback tracks the player and controls stay fixed on ${phone ? 'phone' : 'desktop'}`, async ({ page }) => {
    await page.setViewportSize(phone ? { width: 360, height: 740 } : { width: 1280, height: 800 });
    await page.clock.install();
    await page.goto('/');
    const click = (id: string) => page.locator(id).first().click();
    await click('#welcome [lang="en-GB"]');
    await click('#choices button');
    await click('#choices button');
    await click('#ready');
    const pad = page.locator('#directions');
    const before = await pad.boundingBox();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('ArrowRight');
      await page.clock.runFor(540);
    }
    const feedback = page.locator('#player-feedback');
    await expect(feedback).toBeVisible();
    await expect(feedback).toContainText('Try again');
    expect(await pad.boundingBox()).toEqual(before);
    await click('#home');
    await click('#choices button:nth-child(2)');
    await click('#choices button');
    await expect(page.getByRole('dialog')).toBeVisible();
    await click('#change-round [value=cancel]');
    await expect(page.getByRole('dialog')).toBeHidden();
    await click('#choices button');
    await click('#change-round [value=change]');
    await click('#ready');
    await click('#pause');
    await expect(page.locator('#save-status')).toContainText('saved');
    // Resume exactly at a collision, outside the protected spawn tiles.
    await page.evaluate(() => {
      const key = 'cybertron-learning-quest.alphabet-hunt';
      const save = JSON.parse(localStorage.getItem(key)!);
      save.round.player = save.motion.enemies[0].from;
      save.motion.grace = 0;
      localStorage.setItem(key, JSON.stringify(save));
    });
    await page.reload();
    await click('#welcome [lang="en-GB"]');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    await click('#continue');
    const start = await pad.boundingBox();
    await page.clock.runFor(100);
    await expect(feedback).toContainText('Bump');
    await expect(feedback).toBeVisible();
    expect(await pad.boundingBox()).toEqual(start);
    await page.clock.runFor(1500);
    await expect(feedback).toBeHidden();
    expect(await pad.boundingBox()).toEqual(start);
  });
}
