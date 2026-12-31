// Starts the API on a temporary database, then the web app. Ctrl+C stops everything.
// Ports: API_PORT (default 5000) and WEB_PORT (default 5173).
// WEB_BUILD: a folder under `frontend` with a built app to serve, as the browser test does.
import { spawn, type ChildProcess } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const folder = (name: string) => fileURLToPath(new URL(`../${name}`, import.meta.url))

// Both are run by Node itself, with no shell in between, so they can be stopped reliably.
const api = spawn(process.execPath, ['scripts/demo.ts'], {
  cwd: folder('backend'),
  stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
})
let web: ChildProcess | undefined
let stopping = false

function stop(exitCode = 0) {
  if (stopping) return
  stopping = true
  process.exitCode = exitCode
  web?.kill()
  // The API is asked rather than killed, so it can shut the database down and delete its files.
  if (api.connected) api.send('stop')
  setTimeout(() => api.kill(), 20_000).unref()
  // Let go of the launcher's own channel, if it has one, so this process can end.
  if (process.connected) process.disconnect()
}

api.on('message', (message) => {
  if (message !== 'ready' || stopping) return
  // Without the flag Vite refuses a second server, so the browser test could not run beside a demo.
  const built = process.env.WEB_BUILD
  const args = built ? ['preview', '--outDir', built] : []
  web = spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...args, '--bypass-lock'], {
    cwd: folder('frontend'),
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  web.on('exit', (code) => stop(code ?? 1))
})
api.on('exit', (code) => stop(code ?? 1))

process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
// The browser test starts this script and sends "stop" when it has finished.
process.on('message', (message) => {
  if (message === 'stop') stop()
})
process.on('disconnect', () => stop())
