import { Types } from 'mongoose'
import type { z } from 'zod'
import { AppError } from '../errors.ts'
import { signedIn, type Input } from '../middleware/handle.ts'
import type { claimBody, rejectBody } from '../routes/schemas.ts'
import { ownClaim } from '../serializers.ts'
import * as lifecycle from '../services/lifecycle.ts'

function claimId({ params }: { params: Record<string, string> }) {
  if (!Types.ObjectId.isValid(params.id!)) throw new AppError(404, 'NOT_FOUND')
  return params.id!
}

export async function createClaim(input: Input<z.infer<typeof claimBody>, undefined>) {
  const { claim, item, lost } = await lifecycle.createClaim(signedIn(input), input.params.ref!, input.body)
  return ownClaim(claim, item, lost)
}

export async function withdrawClaim(input: Input<undefined, undefined>) {
  const { claim, item, lost } = await lifecycle.withdrawClaim(signedIn(input), claimId(input))
  return ownClaim(claim, item, lost)
}

export async function approveClaim(input: Input<undefined, undefined>) {
  const { claim, payment } = await lifecycle.approveClaim(signedIn(input), claimId(input))
  return {
    id: claim.id,
    status: claim.status,
    expiresAt: claim.expiresAt,
    payment: {
      status: payment.status,
      amount: payment.amount,
      finderShare: payment.finderShare,
      deskShare: payment.deskShare,
    },
  }
}

export async function rejectClaim(input: Input<z.infer<typeof rejectBody>, undefined>) {
  const { claim } = await lifecycle.rejectClaim(signedIn(input), claimId(input), input.body.reason)
  return { id: claim.id, status: claim.status, rejectReason: claim.rejectReason }
}
