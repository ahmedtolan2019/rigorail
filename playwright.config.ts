import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  // The suite runs against the Vite dev server, which compiles lazy routes on first
  // visit; allow for that cold start under parallel load.
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
    // Engine coverage for Firefox and Safari users on core flows. Always on in CI;
    // locally opt in with E2E_ALL_BROWSERS=1 after `npx playwright install`.
    ...(process.env.CI || process.env.E2E_ALL_BROWSERS
      ? [
          {
            name: 'desktop-firefox',
            // Slower engines on CI runners: same assertions, more time per test.
            timeout: 60_000,
            use: { ...devices['Desktop Firefox'] },
            testMatch: /(template|account|requests-.*)\.spec\.ts/,
          },
          {
            name: 'desktop-webkit',
            // Slower engines on CI runners: same assertions, more time per test.
            timeout: 60_000,
            use: { ...devices['Desktop Safari'] },
            testMatch: /(template|account|requests-.*)\.spec\.ts/,
          },
        ]
      : []),
  ],
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
    },
    // The reference server (VITE_REFERENCE_SCREENS=true) for the deep reference
    // modules; specs opt in with `test.use({ baseURL: referenceURL })`
    // (tests/e2e/reference.ts).
    {
      command:
        'npm run dev:reference -- --host 127.0.0.1 --port 4174 --strictPort',
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: false,
    },
  ],
})
