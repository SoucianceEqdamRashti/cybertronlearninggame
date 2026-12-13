import { openClassic, continueGame } from './start';
import { expect, test } from '@playwright/test';
import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import type { AddressInfo } from 'node:net';

async function openSettings(page: import('@playwright/test').Page) {
  await page.locator('#welcome [lang="en-GB"]').click();
  await page.locator('#choices button').first().click();
  await page.locator('#choices button').first().click();
  await page.locator('#game-menu summary').click();
}

test.use({ serviceWorkers: 'allow' });

test('opens the saved game offline with both voice packs available', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service worker offline emulation is verified in Chromium');
  await openClassic(page);
  await expect(page.locator('#maze canvas')).toBeVisible();
  if (await page.locator('#game-menu').getAttribute('open') === null) await page.locator('#game-menu summary').click();
  await expect(page.getByText('Ready to play offline')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Progress saved on this device.')).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await continueGame(page);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  const audio = page.locator('#prompt-audio');
  await page.getByRole('button', { name: 'Hear the letter' }).click();
  await expect.poll(() => audio.evaluate((clip: HTMLAudioElement) => clip.currentTime)).toBeGreaterThan(0);
  await page.locator('#language').selectOption('sv-SE');
  await page.getByRole('button', { name: 'Hör bokstaven' }).click();
  await expect.poll(() => audio.evaluate((clip: HTMLAudioElement) => ({
    started: clip.currentTime > 0, swedish: clip.currentSrc.includes('sv-se-b'),
  }))).toEqual({ started: true, swedish: true });
});

test('withholds offline readiness if a required voice download fails', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service worker request interception uses Chromium');
  await context.route('**/assets/sv-se-word-cat-*.wav', route => route.fulfill({ status: 503 }));
  await openClassic(page);
  await expect(page.locator('#maze canvas')).toBeVisible();
  if (await page.locator('#game-menu').getAttribute('open') === null) await page.locator('#game-menu summary').click();
  await expect(page.getByText('Offline play is unavailable.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Ready to play offline')).toBeHidden();
});

test('keeps the active build until the player applies the waiting update', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Release update and cache lifecycle are exercised in Chromium');
  let newRelease = false;
  const oldVoiceUrl = 'assets/revision-one-voice.wav';
  const newVoiceUrl = 'assets/revision-two-voice.wav';
  const voices = await readdir('dist/assets');
  const originalVoice = voices.find(name => /^en-gb-b-.+\.wav$/.test(name))!;
  const replacementVoice = voices.find(name => /^sv-se-b-.+\.wav$/.test(name))!;
  const headers: Record<string, string> = { '.js': 'application/javascript', '.css': 'text/css', '.wav': 'audio/wav', '.html': 'text/html' };
  const preview = createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
      const file = path === '/' ? 'index.html' : path.slice(1);
      if (file !== 'index.html' && file !== 'sw.js' && file !== `assets/${basename(file)}`) {
        response.writeHead(404).end();
        return;
      }
      const activeVoice = newRelease ? newVoiceUrl : oldVoiceUrl;
      if ((file === oldVoiceUrl || file === newVoiceUrl) && file !== activeVoice) {
        response.writeHead(404).end();
        return;
      }
      const servedFile = file === activeVoice ? `assets/${newRelease ? replacementVoice : originalVoice}` : file;
      let contents: Uint8Array | string = await readFile(join('dist', servedFile));
      if (file === 'sw.js') {
        contents = contents.toString().replace(/^const ASSETS = (.*);$/m, (_, assets) => `const ASSETS = ${JSON.stringify([...JSON.parse(assets), activeVoice])};`);
        if (newRelease) contents = contents.replace(/^const RELEASE = ".+";/, 'const RELEASE = "candidate-update";');
      }
      if (newRelease && file === 'index.html') contents = contents.toString().replace('<title>Cybertron Learning Quest</title>', '<title>Cybertron Learning Quest · updated</title>');
      response.writeHead(200, { 'Content-Type': headers[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(contents);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>(resolve => preview.listen(0, '127.0.0.1', resolve));
  try {
    await page.goto(`http://127.0.0.1:${(preview.address() as AddressInfo).port}/`);
    await openSettings(page);
    await expect(page.getByText('Ready to play offline')).toBeVisible({ timeout: 15_000 });
    const olderTab = await page.context().newPage();
    await olderTab.goto(page.url());
    await openSettings(olderTab);
    await expect(olderTab.getByText('Ready to play offline')).toBeVisible();
    newRelease = true;
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())?.update(); });
    const apply = page.getByRole('button', { name: 'Apply update' });
    await expect(apply).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveTitle('Cybertron Learning Quest');
    await apply.click();
    await expect(page).toHaveTitle('Cybertron Learning Quest · updated');
    await continueGame(page);
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(olderTab).toHaveTitle('Cybertron Learning Quest');
    const oldVoice = await olderTab.evaluate(async url => {
      const response = await fetch(url, { headers: { Range: 'bytes=0-43' } });
      return { status: response.status, marker: (await response.text()).slice(0, 4) };
    }, oldVoiceUrl);
    expect(oldVoice).toEqual({ status: 206, marker: 'RIFF' });
    await olderTab.close();
  } finally {
    await new Promise<void>(resolve => {
      preview.close(() => resolve());
      preview.closeAllConnections();
    });
  }
});
