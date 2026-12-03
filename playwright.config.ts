import { defineConfig, devices } from '@playwright/test';

// End-to-end tests against local Supabase (`npx supabase start`) and the app on port 3000.
// Locally a running `npm run dev` is reused; CI builds and starts the production app.
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // `npm run dev` renders a new project page in 4–7 s (production: well under 1 s), so local runs wait longer.
  expect: { timeout: process.env.CI ? 5_000 : 15_000 },
  use: {
    baseURL: 'http://localhost:3000',
    locale: 'et-EE',
    timezoneId: 'Europe/Tallinn',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: process.env.CI ? 'npm run build && npm run start' : 'npm run dev',
    url: 'http://localhost:3000/login',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
