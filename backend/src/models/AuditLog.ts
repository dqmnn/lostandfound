import { model, Schema } from 'mongoose'

const schema = new Schema(
  {
    action: { type: String, required: true },
    /** Null when the system acted by itself. */
    actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    item: { type: Schema.Types.ObjectId, ref: 'Item', default: null },
    claim: { type: Schema.Types.ObjectId, ref: 'Claim', default: null },
    /** The account or desk an admin changed. */
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    desk: { type: Schema.Types.ObjectId, ref: 'Desk', default: null },
    /** For a moved item: where it was. */
    fromDesk: { type: Schema.Types.ObjectId, ref: 'Desk', default: null },
    /** Why, when a person had to say. Never private marks, codes or contact details. */
    reason: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

schema.index({ createdAt: -1, _id: -1 })

export const AuditLog = model('AuditLog', schema)
