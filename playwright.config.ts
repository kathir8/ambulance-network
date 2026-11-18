import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e-public', fullyParallel: false, workers: 1,
  use: { baseURL: 'http://127.0.0.1:4200', viewport: { width: 390, height: 844 }, trace: 'retain-on-failure' },
  webServer: { command: 'node tools/serve-public.mjs', url: 'http://127.0.0.1:4200', reuseExistingServer: !process.env['CI'] },
  reporter: [['list'], ['html', { open: 'never' }]],
});
