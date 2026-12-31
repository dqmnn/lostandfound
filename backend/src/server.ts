import { once } from 'node:events'
import { createServer } from 'node:http'
import { createApp } from './app.ts'
import { loadEnv, type Env } from './config/env.ts'
import { connectDatabase, disconnectDatabase } from './db.ts'
import { startJobs } from './services/jobs.ts'
import { demoProvider } from './services/payments.ts'

/** Connects to the database, then listens. Returns a function that stops both. */
export async function startServer(env: Env) {
  await connectDatabase(env.MONGO_URI)
  // Before listening, so that an empty demo database is seeded when the first request comes.
  const stopJobs = await startJobs(demoProvider, env.DEMO_MODE)

  const server = createServer(createApp(env))
  server.listen(env.PORT, env.HOST)
  await once(server, 'listening')
  console.log(`API listening on http://${env.HOST}:${env.PORT}`)

  return async function stop(): Promise<void> {
    await stopJobs()
    const closed = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await closed
    await disconnectDatabase()
  }
}

if (import.meta.main) {
  try {
    const stop = await startServer(loadEnv())
    for (const signal of ['SIGINT', 'SIGTERM'] as const) {
      process.once(signal, () => void stop().then(() => process.exit(0)))
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
