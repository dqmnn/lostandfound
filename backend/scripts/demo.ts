// The API half of `npm run demo`: a temporary database, seed data and the server.
// It always uses its own database, whatever MONGO_URI says, in demo mode with a new secret.
import { randomBytes } from 'node:crypto'
import { loadEnv } from '../src/config/env.ts'
import { seedDemoData } from '../src/seed.ts'
import { startServer } from '../src/server.ts'
import { startReplSet } from './replSet.ts'

async function start() {
  const replSet = await startReplSet()
  const env = loadEnv({
    ...process.env,
    MONGO_URI: replSet.getUri('lostandfound-demo'),
    HOST: '127.0.0.1',
    PORT: process.env.API_PORT ?? '5000',
    JWT_SECRET: randomBytes(32).toString('hex'),
    DEMO_MODE: 'true',
  })
  const stopServer = await startServer(env, seedDemoData)
  process.send?.('ready')

  return async () => {
    await stopServer()
    await replSet.stop()
  }
}

const started = start()
let stopping = false

async function stop() {
  if (stopping) return
  stopping = true
  const stopAll = await started
  await stopAll()
  process.exit(0)
}

// Ctrl+C arrives as SIGINT. The launcher sends "stop", and "disconnect" means it has gone.
process.on('SIGINT', () => void stop())
process.on('SIGTERM', () => void stop())
process.on('message', (message) => {
  if (message === 'stop') void stop()
})
process.on('disconnect', () => void stop())

started.catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
