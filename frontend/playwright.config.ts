import { defineConfig } from '@playwright/test'
import { webUrl } from './e2e/ports.ts'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e/globalSetup.ts',
  forbidOnly: !!process.env.CI,
  // `npm run check` runs everything at once. More browsers than this, or the default five
  // seconds, and a page can take longer than it is waited for. A wait still ends at once.
  workers: 3,
  expect: { timeout: 10_000 },
  reporter: 'list',
  // The Edge already on the computer; no browser is downloaded.
  use: { channel: 'msedge', baseURL: webUrl, locale: 'en-GB', viewport: { width: 360, height: 800 } },
})
