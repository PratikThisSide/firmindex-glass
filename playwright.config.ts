import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:4175'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 2,
  fullyParallel: true,
  use: { baseURL, channel: 'chrome' },
  webServer: {
    command: 'pnpm preview',
    url: baseURL,
    reuseExistingServer: true,
  },
})
