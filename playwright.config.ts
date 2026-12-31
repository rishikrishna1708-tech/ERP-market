import { defineConfig } from '@playwright/test';
import { env } from 'node:process';

const baseURL = env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5173';
const devServerPort = new URL(baseURL).port || '5173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL,
    headless: true,
  },
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${devServerPort}`,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
