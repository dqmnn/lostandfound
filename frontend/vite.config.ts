import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// `npm run demo` and the browser test choose the ports through these two variables.
const webPort = Number(process.env.WEB_PORT ?? 5173)
const apiPort = Number(process.env.API_PORT ?? 5000)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  // Forwards `/api` as the server above does.
  preview: { host: '127.0.0.1', port: webPort, strictPort: true },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    // Above what one test's waits add up to (see the setup file), so that under the load of
    // `check` a slow test ends on the wait that failed rather than on the clock.
    testTimeout: 15_000,
  },
})
