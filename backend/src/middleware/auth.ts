import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { Types } from 'mongoose'
import { AppError } from '../errors.ts'
import { User, type UserDoc } from '../models/User.ts'
import type { Role } from '../models/statuses.ts'

/** The signed-in person, if `authenticate` ran and there is one. */
export const currentUser = (locals: Record<string, unknown>) => locals.user as UserDoc | undefined

/**
 * Loads the person behind a bearer token on every request, so that a ban or a new role
 * takes effect at once. Without a token the request carries on as a visitor.
 */
export function authenticate(secret: string): RequestHandler {
  return async (req, res, next) => {
    const header = req.headers.authorization
    if (header === undefined) return next()

    let id: unknown
    try {
      const token = /^Bearer (.+)$/.exec(header)?.[1] ?? ''
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
      if (typeof payload !== 'string') id = payload.sub
    } catch {
      throw new AppError(401, 'UNAUTHENTICATED')
    }
    const user = typeof id === 'string' && Types.ObjectId.isValid(id) ? await User.findById(id) : null
    if (!user) throw new AppError(401, 'UNAUTHENTICATED')
    if (user.banned) throw new AppError(403, 'BANNED')

    res.locals.user = user
    next()
  }
}

/** Lets through a signed-in person with one of the roles, or with any role if none is given. */
export function requireRole(...allowed: Role[]): RequestHandler {
  return (_req, res, next) => {
    const user = currentUser(res.locals)
    if (!user) throw new AppError(401, 'UNAUTHENTICATED')
    if (allowed.length && !allowed.includes(user.role)) throw new AppError(403, 'FORBIDDEN')
    next()
  }
}
