import cors from 'cors'
import express, { type Express } from 'express'
import helmet from 'helmet'
import type { Env } from './config/env.ts'
import { errorHandler, notFound } from './middleware/errorHandler.ts'
import { apiRouter } from './routes/index.ts'

export function createApp({ CORS_ORIGINS }: Pick<Env, 'CORS_ORIGINS'>): Express {
  const app = express()

  app.use(helmet())
  app.use(cors({ origin: CORS_ORIGINS }))
  app.use(express.json({ limit: '100kb' }))

  app.use('/api', apiRouter)

  app.use(notFound)
  app.use(errorHandler)

  return app
}
