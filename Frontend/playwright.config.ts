import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for the CV Builder end-to-end run.
 *
 * The suite drives the real Angular dev server against the real API. It never
 * starts either one itself, so `scripts/verify-cv.ps1` owns the lifecycle and
 * can report a startup failure as a failed step rather than a mysterious test
 * timeout.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/test-results',
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',

  // A failed CV run should stop at the first failure rather than pile up
  // cascading errors from a broken server.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },

  reporter: [
    ['list'],
    ['json', { outputFile: './e2e/test-results/results.json' }]
  ],

  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:4301',
    // A fixed viewport so the layout assertions are deterministic.
    viewport: { width: 1440, height: 900 },
    // Trace files capture form state and network bodies, including test login
    // credentials. Per-step screenshots below are enough for visual review.
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off'
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ]
});
