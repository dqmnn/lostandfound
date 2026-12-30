import { defineConfig } from '@playwright/test'
import { webUrl } from './e2e/ports.ts'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e/globalSetup.ts',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // The Edge already on the computer; no browser is downloaded.
  use: { channel: 'msedge', baseURL: webUrl, viewport: { width: 360, height: 800 } },
})
