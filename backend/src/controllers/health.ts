import type { RequestHandler } from 'express'
import { isDatabaseConnected } from '../db.ts'
import { AppError } from '../errors.ts'

export const getHealth: RequestHandler = (_req, res) => {
  if (!isDatabaseConnected()) throw new AppError(503, 'DB_UNAVAILABLE')
  res.json({ status: 'ok' })
}
