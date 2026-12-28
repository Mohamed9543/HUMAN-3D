import { defineConfig, devices } from '@playwright/test';

const PORT = 4183;
// Runs the production build on the real server, with its own database, which is emptied at the start. Needs MongoDB.
export const DATABASE = 'mongodb://127.0.0.1:27017/human3d_test_e2e';
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 60_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  outputDir: 'node_modules/.cache/playwright',
  use: { baseURL: `http://localhost:${PORT}`, screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run build && node ../server/tests/e2e-server.js', url: `http://localhost:${PORT}/api/health`, timeout: 120_000,
    env: { NODE_ENV: 'production', HOST: 'localhost', API_PORT: String(PORT), MONGODB_URL: DATABASE, APP_URL: `http://localhost:${PORT}`, LOG_LEVEL: 'warn' },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, testIgnore: /mobile/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile|section|compare|learn|account|ask|a11y/ },
  ],
});
