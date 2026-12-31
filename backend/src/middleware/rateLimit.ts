import type { Request, Response } from 'express'
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit'
import { AppError } from '../errors.ts'
import { currentUser } from './auth.ts'

const address = (req: Request) => ipKeyGenerator(req.ip ?? '')

/** The signed-in person. Visitors share the demo accounts, so there the address counts too. */
export function byPerson(req: Request, res: Response): string {
  const user = currentUser(res.locals)!
  return user.demo ? `${user.id} ${address(req)}` : user.id
}

/** The address together with the account that somebody is trying to enter. */
export function byAccount(req: Request): string {
  const { email } = (req.body ?? {}) as { email?: unknown }
  return `${address(req)} ${typeof email === 'string' ? email.trim().toLowerCase() : ''}`
}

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
