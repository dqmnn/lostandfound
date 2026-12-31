import express, { Router } from 'express'
import { photos, rateLimits } from '../config/rules.ts'
import type { Env } from '../config/env.ts'
import {
  getLedger,
  getStats,
  listAudit,
  listDesks,
  listDisputes,
  listUsers,
  patchDesk,
  patchUser,
  postDesk,
} from '../controllers/admin.ts'
import {
  approveClaim,
  createClaim,
  getPickup,
  handOver,
  reissueCode,
  openDispute,
  payClaim,
  resolveDispute,
  refundClaim,
  rejectClaim,
  withdrawClaim,
} from '../controllers/claims.ts'
import { checkIn, disposeItem, getItemClaims, getQueue, logWalkIn, moveItem } from '../controllers/desk.ts'
import { getHealth } from '../controllers/health.ts'
import {
  closeItem,
  createFound,
  createLost,
  getItem,
  listItems,
  patchItem,
  withdrawItem,
} from '../controllers/items.ts'
import { myClaims, myItems, myMatches, myNotifications, readNotifications } from '../controllers/me.ts'
import { getMeta } from '../controllers/meta.ts'
import { getPhoto, uploadPhoto } from '../controllers/photos.ts'
import { authenticate, requireRole } from '../middleware/auth.ts'
import { handle, signedIn } from '../middleware/handle.ts'
import { byAccount, byPerson, limiter } from '../middleware/rateLimit.ts'
import { demoProvider, type PaymentProvider } from '../services/payments.ts'
import { demoSignIn, login, register } from '../services/accounts.ts'
import { publicUser } from '../serializers.ts'
import * as schema from './schemas.ts'

export type RouterConfig = Pick<Env, 'JWT_SECRET' | 'DEMO_MODE'> & {
  /** Tests pass their own to watch it or to slow it down. */
  payments?: PaymentProvider
}

/** Built for each app, so that each counts its rate limits for itself. */
export function createApiRouter(config: RouterConfig): Router {
  const { JWT_SECRET: secret, DEMO_MODE: demo, payments = demoProvider } = config
  const router = Router()
  const visitor = authenticate(secret)
  const user = [visitor, requireRole()]
  const staff = [visitor, requireRole('staff', 'admin')]

  router.get('/health', getHealth)
  router.get('/meta', handle({}, () => getMeta(demo)))

  router.post(
    '/auth/register',
    limiter(rateLimits.register),
    handle({ body: schema.registerBody, status: 201 }, ({ body }) => register(body, { secret, demo })),
  )
  router.post(
    '/auth/login',
    limiter(rateLimits.signInPerAddress, { skipSuccessfulRequests: true }),
    limiter(rateLimits.signIn, { skipSuccessfulRequests: true, keyGenerator: byAccount }),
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

  router.get('/items', visitor, handle({ query: schema.feedQuery }, listItems))
  router.get('/items/:ref', visitor, handle({}, getItem))
  const reportLimit = limiter(rateLimits.report, { keyGenerator: byPerson })
  router.post('/items/found', user, reportLimit, handle({ body: schema.foundBody, status: 201 }, createFound))
  router.post('/items/lost', user, reportLimit, handle({ body: schema.lostBody, status: 201 }, createLost))
  // Validated once the type of item is known.
  router.patch('/items/:ref', user, handle({ body: schema.anyBody }, patchItem))
  router.post('/items/:ref/withdraw', user, handle({}, withdrawItem))
  router.post('/items/:ref/close', user, handle({}, closeItem))

  const claimLimit = limiter(rateLimits.claim, { keyGenerator: byPerson })
  router.post(
    '/items/:ref/claims',
    user,
    claimLimit,
    handle({ body: schema.claimBody, status: 201 }, createClaim),
  )
  router.post('/claims/:id/withdraw', user, handle({}, withdrawClaim))

  router.post('/claims/:id/pay', user, handle({}, payClaim(payments)))

  router.post('/claims/:id/dispute', user, handle({ body: schema.reasonBody }, openDispute))
  router.get('/claims/:id/pickup', user, handle({}, getPickup))

  const uploadLimit = limiter(rateLimits.upload, { keyGenerator: byPerson })
  // Its own size limit: the body is read only once the person is known.
  const imageBody = express.raw({ type: () => true, limit: photos.maxBytes })
  router.post('/photos', user, uploadLimit, imageBody, uploadPhoto)
  router.get('/photos/:id', visitor, getPhoto)

  router.get('/me/items', user, handle({ query: schema.pageQuery }, myItems))
  router.get('/me/claims', user, handle({ query: schema.pageQuery }, myClaims))

  router.get('/me/matches', user, handle({ query: schema.pageQuery }, myMatches))
  router.get('/me/notifications', user, handle({ query: schema.pageQuery }, myNotifications))
  router.post('/me/notifications/read', user, handle({ body: schema.readBody }, readNotifications))

  router.get('/desk/queue', staff, handle({ query: schema.queueQuery }, getQueue))
  router.post('/desk/walk-ins', staff, handle({ body: schema.walkInBody, status: 201 }, logWalkIn))
  router.post('/desk/items/:ref/check-in', staff, handle({ body: schema.checkInBody }, checkIn))
  router.get('/desk/items/:ref/claims', staff, handle({ query: schema.pageQuery }, getItemClaims))
  router.post('/desk/claims/:id/approve', staff, handle({ body: schema.approveBody }, approveClaim))
  router.post('/desk/claims/:id/reject', staff, handle({ body: schema.reasonBody }, rejectClaim))
  router.post('/desk/claims/:id/refund', staff, handle({ body: schema.reasonBody }, refundClaim(payments)))

  router.post('/desk/claims/:id/reissue-code', staff, handle({}, reissueCode))
  const pickupLimit = limiter(rateLimits.pickup, { keyGenerator: byPerson })
  router.post('/desk/pickup', staff, pickupLimit, handle({ body: schema.pickupBody }, handOver(payments)))

  router.post('/desk/items/:ref/move', staff, handle({ body: schema.moveBody }, moveItem))

  const admin = [visitor, requireRole('admin')]
  router.get('/admin/stats', admin, handle({}, getStats))
  router.get('/admin/ledger', admin, handle({ query: schema.pageQuery }, getLedger))
  router.get('/admin/disputes', admin, handle({ query: schema.pageQuery }, listDisputes))
  router.get('/admin/users', admin, handle({ query: schema.usersQuery }, listUsers))
  router.patch('/admin/users/:id', admin, handle({ body: schema.userChangeBody }, patchUser))
  router.get('/admin/desks', admin, handle({ query: schema.pageQuery }, listDesks))
  router.post('/admin/desks', admin, handle({ body: schema.deskBody, status: 201 }, postDesk))
  router.patch('/admin/desks/:id', admin, handle({ body: schema.deskChangeBody }, patchDesk))
  router.get('/admin/audit', admin, handle({ query: schema.pageQuery }, listAudit))
  router.post(
    '/admin/disputes/:id/resolve',
    admin,
    handle({ body: schema.resolveBody }, resolveDispute(payments)),
  )
  router.post('/admin/items/:ref/dispose', admin, handle({ body: schema.reasonBody }, disposeItem))

  return router
}
