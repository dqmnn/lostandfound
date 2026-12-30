import { Types } from 'mongoose'
import type { z } from 'zod'
import { AppError } from '../errors.ts'
import { signedIn, type Input } from '../middleware/handle.ts'
import { Claim } from '../models/Claim.ts'
import { Item } from '../models/Item.ts'
import { Transaction } from '../models/Transaction.ts'
import type { claimBody, reasonBody } from '../routes/schemas.ts'
import { ownClaim } from '../serializers.ts'
import * as checkout from '../services/checkout.ts'
import * as lifecycle from '../services/lifecycle.ts'
import type { PaymentProvider } from '../services/payments.ts'

function claimId({ params }: { params: Record<string, string> }) {
  if (!Types.ObjectId.isValid(params.id!)) throw new AppError(404, 'NOT_FOUND')
  return params.id!
}

/** The claim as its claimant sees it, read again after a change. */
async function mine(id: string) {
  const claim = await Claim.findById(id).orFail()
  const [item, lost, payment] = await Promise.all([
    Item.findById(claim.item).orFail(),
    Item.findById(claim.lostItem).orFail(),
    Transaction.findOne({ claim: claim._id }),
  ])
  return ownClaim(claim, item, lost, payment)
}

export function payClaim(provider: PaymentProvider) {
  return async (input: Input<undefined, undefined>) => {
    const id = claimId(input)
    await checkout.pay(provider, signedIn(input), id)
    return mine(id)
  }
}

export function refundClaim(provider: PaymentProvider) {
  return async (input: Input<z.infer<typeof reasonBody>, undefined>) => {
    const id = claimId(input)
    await lifecycle.refundClaim(signedIn(input), id, input.body.reason)
    await checkout.settle(provider, id)
    return { id, status: 'refunded' }
  }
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

export async function rejectClaim(input: Input<z.infer<typeof reasonBody>, undefined>) {
  const { claim } = await lifecycle.rejectClaim(signedIn(input), claimId(input), input.body.reason)
  return { id: claim.id, status: claim.status, rejectReason: claim.rejectReason }
}
