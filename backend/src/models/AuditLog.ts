import { model, Schema } from 'mongoose'

const schema = new Schema(
  {
    action: { type: String, required: true },
    /** Null when the system acted by itself. */
    actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    claim: { type: Schema.Types.ObjectId, ref: 'Claim', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

schema.index({ createdAt: -1, _id: -1 })

export const AuditLog = model('AuditLog', schema)
