import { Router } from 'express'
import { rateLimits } from '../config/rules.ts'
import type { Env } from '../config/env.ts'
import { getHealth } from '../controllers/health.ts'
import { getMeta } from '../controllers/meta.ts'
import { handle } from '../middleware/handle.ts'

export type RouterConfig = Pick<Env, 'JWT_SECRET' | 'DEMO_MODE'>

/** Built for each app, so that each counts its rate limits for itself. */
export function createApiRouter({ DEMO_MODE: demo }: RouterConfig): Router {
  const router = Router()
  router.get('/health', getHealth)
  router.get('/meta', handle({}, () => getMeta(demo)))

  return router
}
