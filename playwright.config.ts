import { defineConfig } from '@playwright/test'

// Runs against the built app: `npm run build` first. The remote's tests need
// the pairing room (ROOM_ORIGIN, http://localhost:8799 by default) and are
// skipped when it isn't running.
//
// Files are `.e2e.ts` so Vitest never picks them up.
export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.e2e\.ts$/,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:5217/prompter/', locale: 'en-GB', viewport: { width: 1280, height: 800 }, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
  webServer: { command: 'npm run preview', url: 'http://localhost:5217/prompter/', reuseExistingServer: true },
})
