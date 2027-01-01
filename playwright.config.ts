import { defineConfig } from '@playwright/test';

const port = Number(process.env.CYBERTRON_PREVIEW_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './browser-tests',
  testIgnore: ['**/lost-world/**'],
  use: {
    baseURL,
    browserName: process.env.PLAYWRIGHT_BROWSER === 'webkit' ? 'webkit' : 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    serviceWorkers: 'block',
    video: process.env.CYBERTRON_RECORD_VIDEO === '1' ? 'on' : 'off',
  },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
  },
});
