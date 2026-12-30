import { model, Schema } from 'mongoose'
import { transactionStatuses } from './statuses.ts'

const schema = new Schema(
  {
    claim: { type: Schema.Types.ObjectId, ref: 'Claim', required: true, unique: true },
    item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    desk: { type: Schema.Types.ObjectId, ref: 'Desk', required: true },
    payer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Null when the finder has no account: nothing is owed to them. */
    finder: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: transactionStatuses, required: true },
    amount: { type: Number, required: true },
    finderShare: { type: Number, required: true },
    deskShare: { type: Number, required: true },
    /** What the payment provider calls the payment. */
    providerRef: { type: String, default: null },
    /** A release or refund the provider has not confirmed yet. */
    providerPending: { type: Boolean, default: false },
  },
  { timestamps: true },
)

export const Transaction = model('Transaction', schema)
