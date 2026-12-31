import type { RequestHandler } from 'express'
import type { z } from 'zod'
import { currentUser } from './auth.ts'
import type { UserDoc } from '../models/User.ts'

export interface Input<Body, Query> {
  body: Body
  query: Query
  params: Record<string, string>
  /** Undefined for a visitor. */
  user: UserDoc | undefined
}

/** Validates a request, runs the controller and sends what it returns. */
export function handle<Body = undefined, Query = undefined>(
  schemas: { body?: z.ZodType<Body>; query?: z.ZodType<Query>; status?: number },
  controller: (input: Input<Body, Query>) => unknown,
): RequestHandler {
  return async (req, res) => {
    const result = await controller({
      body: (schemas.body ? schemas.body.parse(req.body) : undefined) as Body,
      query: (schemas.query ? schemas.query.parse(req.query) : undefined) as Query,
      params: Object.fromEntries(Object.entries(req.params).map(([key, value]) => [key, String(value)])),
      user: currentUser(res.locals),
    })
    res.status(schemas.status ?? 200).json(result)
  }
}

/** The signed-in person on a route behind `requireRole`. */
export function signedIn({ user }: { user: UserDoc | undefined }): UserDoc {
  if (!user) throw new Error('This route is missing requireRole().')
  return user
}
