// Everything that talks to the payment provider. It is always called outside a database
// transaction, because MongoDB may run a transaction again.
import { AppError } from '../errors.ts'
import { Claim } from '../models/Claim.ts'
import { Transaction } from '../models/Transaction.ts'
import type { UserDoc } from '../models/User.ts'
import * as lifecycle from './lifecycle.ts'
import type { PaymentProvider } from './payments.ts'

/** Takes the owner's money into escrow. Paying twice, or twice at once, pays once. */
export async function pay(provider: PaymentProvider, user: UserDoc, claimId: string) {
  const claim = await Claim.findOne({ _id: claimId, claimant: user._id })
  if (!claim) throw new AppError(404, 'NOT_FOUND')
  if (claim.status === 'paid') return
  if (claim.status === 'expired') throw new AppError(409, 'APPROVAL_EXPIRED')
  if (claim.status !== 'approved') throw new AppError(409, 'INVALID_STATE')
  if (claim.expiresAt! <= new Date()) throw new AppError(409, 'APPROVAL_EXPIRED')

  const payment = await Transaction.findOne({ claim: claim._id }).orFail()
  const request = { key: claim.id, amount: payment.amount }
  const charge = await provider.startPayment({ ...request, payer: user.id })
  if (charge.state === 'failed') throw new AppError(402, 'PAYMENT_FAILED')
  if (charge.state === 'pending') return

  try {
    await lifecycle.confirmPayment(claim.id, charge.reference)
  } catch (error) {
    // The approval ended while the provider was working. Money that never reached escrow goes back.
    if (error instanceof AppError) {
      const current = await Transaction.findOne({ claim: claim._id }).orFail()
      if (current.status === 'awaiting_payment' || current.status === 'cancelled') {
        await provider.refund(request)
      }
    }
    throw error
  }
}

/**
 * Passes finished releases and refunds on to the provider. What fails stays marked and is
 * tried again by the jobs, so one failure never undoes what already happened at the desk.
 */
export async function settle(provider: PaymentProvider, claimId?: string) {
  const waiting = await Transaction.find({ providerPending: true, ...(claimId && { claim: claimId }) })
  for (const payment of waiting) {
    const request = { key: payment.claim.toString(), amount: payment.amount }
    try {
      // A waived claim has nothing to move.
      if (payment.amount > 0) {
        if (payment.status === 'refunded') await provider.refund(request)
        else {
          await provider.release({
            ...request,
            finder: payment.finder?.toString() ?? null,
            finderShare: payment.finderShare,
          })
        }
      }
      await Transaction.updateOne({ _id: payment._id }, { providerPending: false })
    } catch (error) {
      console.error(error)
    }
  }
}
