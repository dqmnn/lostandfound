import { rateLimit, type Options } from 'express-rate-limit'
import { AppError } from '../errors.ts'

/** A limit of its own for each app, counted by address unless the options say otherwise. */
export function limiter({ limit, windowMs }: { limit: number; windowMs: number }, options: Partial<Options> = {}) {
  return rateLimit({
    limit,
    windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED')),
    ...options,
  })
}
