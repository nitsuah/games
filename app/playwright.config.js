// @ts-check
const { defineConfig, devices } = require('@playwright/test');

/**
 * @see https://playwright.dev/docs/test-configuration
 */
module.exports = defineConfig({
  testDir: './e2e',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  // HTML report plus JUnit XML; CI uploads both, whether or not the run passed.
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: 'http://localhost:3000',
    /* Evidence for failures, kept per attempt so a retry never overwrites the first. */
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // The iPhone touch tests again, on Safari's engine. Not a real-device check.
      name: 'webkit-mobile',
      testMatch: 'standalone-mobile.spec.js',
      grep: /iPhone/,
      use: { ...devices['iPhone 13'], browserName: 'webkit' },
    },
  ],

  /* Run your local dev server before starting the tests */
  // In CI, the server is started manually before tests run
  // Locally, auto-start the dev server
  webServer: process.env.CI ? undefined : {
    command: 'npm run dev',
    env: { NEXT_PUBLIC_E2E_HOOKS: '1' },
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120000,
  },
});
