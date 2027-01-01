import { defineConfig } from '@playwright/test';
import base from '../../playwright.config';

const port = Number(process.env.CYBERTRON_LOST_WORLD_PORT ?? 4174);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  ...base,
  testDir: '.',
  testIgnore: [],
  outputDir: '../../test-results/lost-world',
  use: { ...base.use, baseURL },
  webServer: {
    cwd: process.cwd(),
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
  },
});
