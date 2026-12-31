import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

const preinstalled = '/opt/pw-browsers/chromium'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 25_000,
  expect: { timeout: 6_000 },
  fullyParallel: true,
  workers: 3,
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:5173',
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    screenshot: 'only-on-failure',
    ...(existsSync(preinstalled) && { launchOptions: { executablePath: preinstalled } }),
  },
  webServer: {
    command: 'npx vite --mode emulator --host localhost',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
})
