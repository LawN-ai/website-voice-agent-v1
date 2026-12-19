import { defineConfig, devices } from '@playwright/test'

// E2E tests run against a deployed app (e.g. the Azure staging app in CI).
// Set STAGING_URL to the site to test; defaults to a local `next start` server.
const baseURL = process.env.STAGING_URL ?? 'http://localhost:3000'

// Everything the PR evidence comment needs goes under e2e-evidence/ (uploaded by the workflow
// and read by .github/scripts/build-evidence-comment.mjs).
export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  retries: 0,
  outputDir: 'e2e-evidence/test-results',
  reporter: [
    ['list'],
    ['json', { outputFile: 'e2e-evidence/results.json' }],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],
  use: {
    baseURL,
    ...devices['Desktop Chrome'],
    screenshot: 'only-on-failure',
  },
})
