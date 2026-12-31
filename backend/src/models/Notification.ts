import { model, Schema } from 'mongoose'

export const notificationTypes = [
  'item_checked_in',
  'claim_received',
  'claim_approved',
  'claim_rejected',
  'claim_withdrawn',
  'claim_paid',
  'claim_refunded',
  'item_returned',
  'reward_released',
  'code_reissued',
  'reward_waived',
  'dispute_opened',
  'dispute_resolved',
  'item_moved',
  'item_disposed',
  'report_expired',
  'claim_expired',
  'match_found',
] as const
export type NotificationType = (typeof notificationTypes)[number]

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** A key the web app turns into words. */
    type: { type: String, enum: notificationTypes, required: true },
    item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    claim: { type: Schema.Types.ObjectId, ref: 'Claim', default: null },
    read: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

schema.index({ user: 1, createdAt: -1 })

export const Notification = model('Notification', schema)
