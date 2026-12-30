import { Router } from 'express'
import { rateLimits } from '../config/rules.ts'
import type { Env } from '../config/env.ts'
import { getHealth } from '../controllers/health.ts'
import { getMeta } from '../controllers/meta.ts'
import { authenticate, requireRole } from '../middleware/auth.ts'
import { handle, signedIn } from '../middleware/handle.ts'
import { limiter } from '../middleware/rateLimit.ts'
import { demoSignIn, login, register } from '../services/accounts.ts'
import { publicUser } from '../serializers.ts'
import * as schema from './schemas.ts'

export type RouterConfig = Pick<Env, 'JWT_SECRET' | 'DEMO_MODE'>

/** Built for each app, so that each counts its rate limits for itself. */
export function createApiRouter({ JWT_SECRET: secret, DEMO_MODE: demo }: RouterConfig): Router {
  const router = Router()
  const visitor = authenticate(secret)
  const user = [visitor, requireRole()]
  const staff = [visitor, requireRole('staff', 'admin')]

  router.get('/health', getHealth)
  router.get('/meta', handle({}, () => getMeta(demo)))

  router.post(
    '/auth/register',
    limiter(rateLimits.register),
    handle({ body: schema.registerBody, status: 201 }, ({ body }) => register(body, secret)),
  )
  router.post(
    '/auth/login',
    limiter(rateLimits.signIn, { skipSuccessfulRequests: true }),
    handle({ body: schema.loginBody }, ({ body }) => login(body.email, body.password, secret)),
  )
  if (demo) {
    router.post(
      '/auth/demo',
      limiter(rateLimits.demoSignIn),
      handle({ body: schema.demoBody }, ({ body }) => demoSignIn(body.role, secret)),
    )
  }
  router.get('/auth/me', user, handle({}, (input) => publicUser(signedIn(input))))

  return router
}
