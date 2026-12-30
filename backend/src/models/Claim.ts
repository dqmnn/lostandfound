import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { waivers } from '../config/rules.ts'
import { blockingClaimStatuses, claimStatuses, openClaimStatuses, rejectCodes } from './statuses.ts'

const waiver = new Schema(
  { reason: { type: String, enum: waivers.reasons, required: true }, note: { type: String, default: '' } },
  { _id: false },
)

const dispute = new Schema(
  {
    reason: { type: String, required: true },
    openedAt: { type: Date, required: true },
    resolvedAt: { type: Date, default: null },
    /** `refunded` or `dismissed`, once an admin has decided. */
    resolution: { type: String, enum: ['refunded', 'dismissed', null], default: null },
    note: { type: String, default: '' },
  },
  { _id: false },
)

const schema = new Schema(
  {
    item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    claimant: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lostItem: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    status: { type: String, enum: claimStatuses, default: 'pending' },
    /** Which of the person's few open claims this is. */
    slot: { type: Number, required: true },
    /** What the claimant asked for, and what the desk granted. */
    waiverRequest: { type: waiver, default: null },
    waiver: { type: waiver, default: null },
    rejectReason: { type: String, default: null },
    /** Set instead of a reason when the system rejects: a key the web app turns into words. */
    rejectCode: { type: String, enum: [...rejectCodes, null], default: null },
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
    /** When an approval that is not paid expires. */
    expiresAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    /** Only the claimant is ever sent this, so it is left out of every query that does not ask. */
    pickupCode: { type: String, default: null, select: false },
    pickupTries: { type: Number, default: 0 },
    /** The latest one. Its transaction says whether it is still open. */
    dispute: { type: dispute, default: null },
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
