import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 960 },
    baseURL: process.env.JUICE_SHOP_URL ?? 'http://127.0.0.1:3000',
    locale: 'en-US',
    timezoneId: 'Europe/Moscow',
    reducedMotion: 'reduce',
    actionTimeout: 8000
  }
})
