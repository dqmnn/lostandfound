import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import { apiPort, webPort, webUrl } from './ports.ts'

/**
 * Starts the demo for the tests. Playwright's own `webServer` kills its process on Windows,
 * which would leave the temporary database files behind, so the demo is asked to stop instead.
 */
export default async function globalSetup() {
  // The app as it is shipped, in its own folder. The development server sends it in hundreds of
  // pieces, which is slow enough for long tests to run out of time when everything runs at once.
  const built = 'node_modules/.tmp/e2e'
  const build = spawnSync(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'build', '--outDir', built, '--emptyOutDir', '--logLevel', 'warn', '--bypass-lock'],
    { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'inherit' },
  )
  if (build.status !== 0) throw new Error('The app did not build.')

  const demo = spawn(process.execPath, [fileURLToPath(new URL('../../scripts/demo.ts', import.meta.url))], {
    env: { ...process.env, API_PORT: String(apiPort), WEB_PORT: String(webPort), WEB_BUILD: built },
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  })
  const exited = once(demo, 'exit')

  async function stop() {
    if (demo.connected) demo.send('stop')
    await exited
  }

  // The first run may have to download the database program.
  const deadline = Date.now() + 180_000
  // Asks through the web app, so both halves must be up.
  while (!(await fetch(`${webUrl}/api/health`).then((res) => res.ok, () => false))) {
    if (demo.exitCode !== null) throw new Error('The demo stopped before it was ready.')
    if (Date.now() > deadline) {
      await stop()
      throw new Error('The demo was not ready in time.')
    }
    await sleep(250)
  }

  return stop
}
