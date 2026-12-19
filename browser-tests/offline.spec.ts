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

function markUpdated(homepage: string) {
  return homepage.replace(/(<meta name="cybertron-release" content=")[a-f0-9]{20}"/,
    (_, prefix) => `${prefix}1234567890abcdef1234"`);
}

test.use({ serviceWorkers: 'allow' });

for (const retiredBundle of [false, true]) test(retiredBundle
  ? 'recovers from a cached homepage whose game bundle was retired'
  : 'recovers from a cached homepage after a markup-only update', async ({ context }) => {
  const html = await readFile('dist/index.html', 'utf8');
  const oldEntry = html.match(/assets\/index-[^"]+\.js/)![0];
  const nextEntry = retiredBundle ? 'assets/index-cache-regression.js' : oldEntry;
  const mount = '/cybertronlearninggame/';
  let published = false;
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    let file = url.pathname.slice(mount.length) || 'index.html';
    const fresh = published && (url.pathname === `${mount}index.html` || url.searchParams.has('__cybertron_refresh'));
    if (!url.pathname.startsWith(mount) || (file !== 'index.html' && file !== `assets/${basename(file)}`)
        || (retiredBundle && published && file === oldEntry)) {
      response.writeHead(404).end();
      return;
    }
    if (file === nextEntry) file = oldEntry;
    try {
      const body = file === 'index.html' && fresh
        ? markUpdated(html).replaceAll(oldEntry, nextEntry).replace('<title>Cybertron Learning Quest</title>', '<title>Fresh release</title>')
        : await readFile(join('dist', file));
      const types: Record<string, string> = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
      response.writeHead(200, {
        'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': url.pathname === mount && !fresh ? 'max-age=600' : 'no-store',
      }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}${mount}`;
    const first = await context.newPage();
    await first.goto(url);
    await expect(first).toHaveTitle('Cybertron Learning Quest');
    await first.close();
    published = true;
    const returning = await context.newPage();
    await returning.goto(url);
    await expect(returning).toHaveTitle('Fresh release');
    await expect(returning.getByRole('heading', { name: 'Språk / Language' })).toBeVisible();
    await expect(returning).toHaveURL(`${url}index.html`);
    await returning.close();
  } finally {
    await new Promise<void>(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }
});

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

for (const legacy of [false, true]) {
  test(legacy ? 'upgrades a legacy cache-first worker without an Apply update action' :
    'opens the latest release online and installs it automatically for offline play', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Release update and cache lifecycle are exercised in Chromium');
    let newRelease = false;
    let newWorker = false;
    const oldVoiceUrl = 'assets/revision-one-voice.wav';
    const newVoiceUrl = 'assets/revision-two-voice.wav';
    const assets = await readdir('dist/assets');
    const originalVoice = assets.find(name => /^en-gb-b-.+\.wav$/.test(name))!;
    const replacementVoice = assets.find(name => /^sv-se-b-.+\.wav$/.test(name))!;
    const originalEntry = assets.find(name => /^index-.+\.js$/.test(name))!;
    const newEntry = 'index-revision-two.js';
    const headers: Record<string, string> = { '.js': 'application/javascript', '.css': 'text/css', '.wav': 'audio/wav', '.html': 'text/html' };
    const preview = createServer(async (request, response) => {
      try {
        const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
        const file = path === '/' ? 'index.html' : path.slice(1);
        if (file !== 'index.html' && file !== 'sw.js' && file !== `assets/${basename(file)}`) {
          response.writeHead(404).end();
          return;
        }
        const activeVoice = newRelease && newWorker ? newVoiceUrl : oldVoiceUrl;
        if ((file === oldVoiceUrl || file === newVoiceUrl) && file !== activeVoice) {
          response.writeHead(404).end();
          return;
        }
        const servedFile = file === activeVoice ? `assets/${newWorker ? replacementVoice : originalVoice}`
          : file === `assets/${newEntry}` ? `assets/${originalEntry}` : file;
        let contents: Uint8Array | string = await readFile(join('dist', servedFile));
        if (file === 'sw.js') {
          contents = contents.toString().replace(/^const ASSETS = (.*);$/m, (_, assets) => `const ASSETS = ${JSON.stringify([...JSON.parse(assets), activeVoice])};`);
          if (newWorker) {
            contents = contents.replace(/^const RELEASE = ".+";/, 'const RELEASE = "candidate-update";')
              .replace(`assets/${originalEntry}`, `assets/${newEntry}`);
          } else if (legacy) {
            contents = contents.replace('    await self.skipWaiting();', '')
              .replace("response = await fetch(request, { cache: 'no-store' });", 'return await current.match(index) ?? fetch(request);');
          }
        }
        if (newRelease && file === 'index.html') contents = markUpdated(contents.toString())
          .replace('<title>Cybertron Learning Quest</title>', '<title>Cybertron Learning Quest · updated</title>')
          .replace(originalEntry, newEntry);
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
      await page.evaluate(() => {
        document.title = 'Playing the first release';
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          document.documentElement.dataset.updated = 'true';
        }, { once: true });
      });
      newRelease = true;
      const newTab = await context.newPage();
      await newTab.goto(page.url());
      if (legacy) {
        await expect(newTab).toHaveTitle('Cybertron Learning Quest');
      } else {
        await expect(newTab).toHaveTitle('Cybertron Learning Quest · updated');
        await openSettings(newTab);
        await expect(newTab.getByText('Offline play is unavailable.')).toBeVisible();
      }
      newWorker = true;
      await newTab.reload();
      await expect(page.locator('html')).toHaveAttribute('data-updated', 'true', { timeout: 15_000 });
      await newTab.reload();
      await expect(newTab).toHaveTitle('Cybertron Learning Quest · updated');
      await expect(newTab.getByRole('heading', { name: 'Språk / Language' })).toBeVisible();
      await expect(newTab.locator('#apply-update')).toHaveCount(0);
      await expect(page).toHaveTitle('Playing the first release');
      await expect(olderTab).toHaveTitle('Cybertron Learning Quest');
      const oldVoice = await olderTab.evaluate(async url => {
        const response = await fetch(url, { headers: { Range: 'bytes=0-43' } });
        return { status: response.status, marker: (await response.text()).slice(0, 4) };
      }, oldVoiceUrl);
      expect(oldVoice).toEqual({ status: 206, marker: 'RIFF' });
      await context.setOffline(true);
      await newTab.reload();
      await expect(newTab).toHaveTitle('Cybertron Learning Quest · updated');
      await olderTab.close();
      await newTab.close();
    } finally {
      await new Promise<void>(resolve => {
        preview.close(() => resolve());
        preview.closeAllConnections();
      });
    }
  });
}
