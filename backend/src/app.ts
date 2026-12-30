import cors from 'cors'
import express, { type Express } from 'express'
import helmet from 'helmet'
import type { Env } from './config/env.ts'
import { errorHandler, notFound } from './middleware/errorHandler.ts'
import { createApiRouter, type RouterConfig } from './routes/index.ts'

export function createApp(config: RouterConfig & Pick<Env, 'CORS_ORIGINS' | 'TRUST_PROXY'>): Express {
  const app = express()

  // Only the proxies we run are believed about the visitor's address.
  app.set('trust proxy', config.TRUST_PROXY)
  app.use(helmet())
  app.use(cors({ origin: config.CORS_ORIGINS }))
  app.use(express.json({ limit: '100kb' }))

  app.use('/api', createApiRouter(config))

  app.use(notFound)
  app.use(errorHandler)

  return app
}
