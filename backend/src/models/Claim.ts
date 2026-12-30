import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { blockingClaimStatuses, claimStatuses, openClaimStatuses } from './statuses.ts'

const schema = new Schema(
  {
    item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    claimant: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lostItem: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    status: { type: String, enum: claimStatuses, default: 'pending' },
    /** Which of the person's few open claims this is. */
    slot: { type: Number, required: true },
    rejectReason: { type: String, default: null },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
    /** When an approval that is not paid expires. */
    expiresAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true },
)

// One claim per person per item, whatever the requests do at the same time.
schema.index(
  { item: 1, claimant: 1 },
  { unique: true, partialFilterExpression: { status: { $in: blockingClaimStatuses } } },
)
// Slots run from 0 to the limit, so the database itself holds the limit on open claims.
schema.index(
  { claimant: 1, slot: 1 },
  { unique: true, partialFilterExpression: { status: { $in: openClaimStatuses } } },
)
schema.index({ item: 1, status: 1 })
schema.index({ claimant: 1, createdAt: -1 })

export const Claim = model('Claim', schema)
export type ClaimDoc = HydratedDocument<InferSchemaType<typeof schema>>
