import { chooseHero, openGame, openLearning } from './start';
import { expect, test } from '@playwright/test';
import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import type { AddressInfo } from 'node:net';

async function openSettings(page: import('@playwright/test').Page) {
  await chooseHero(page);
  await openLearning(page);
}

test.use({ serviceWorkers: 'allow' });

test('starts a fresh game offline with both voice packs available', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service worker offline emulation is verified in Chromium');
  await openGame(page);
  await openLearning(page);
  await expect(page.getByText('Ready to play offline')).toBeVisible({ timeout: 15_000 });

  await context.setOffline(true);
  await page.reload();
  await chooseHero(page);
  const audio = page.locator('#prompt-audio');
  await page.locator('#brief-replay').click();
  await expect.poll(() => audio.evaluate((clip: HTMLAudioElement) => clip.currentTime)).toBeGreaterThan(0);
  await page.reload();
  await chooseHero(page, 'sv-SE');
  await page.locator('#brief-replay').click();
  await expect.poll(() => audio.evaluate((clip: HTMLAudioElement) => ({
    started: clip.currentTime > 0, swedish: clip.currentSrc.includes('sv-se-b'),
  }))).toEqual({ started: true, swedish: true });
});

test('withholds offline readiness if a required voice download fails', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service worker request interception uses Chromium');
  await context.route('**/assets/sv-se-word-cat-*.wav', route => route.fulfill({ status: 503 }));
  await openGame(page);
  await openLearning(page);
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
    await expect(page.getByRole('heading', { name: 'Språk / Language' })).toBeVisible();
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
