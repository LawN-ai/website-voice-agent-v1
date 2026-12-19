import { defineConfig, devices } from '@playwright/test'

// E2E tests run against a deployed app (e.g. the Azure staging app in CI).
// Set STAGING_URL to the site to test; defaults to a local `next start` server.
const baseURL = process.env.STAGING_URL ?? 'http://localhost:3000'

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL,
    ...devices['Desktop Chrome'],
  },
})
