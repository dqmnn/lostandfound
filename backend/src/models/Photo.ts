import { model, Schema } from 'mongoose'
import { photos } from '../config/rules.ts'

const schema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Null until a report or a check-in uses it. */
    item: { type: Schema.Types.ObjectId, ref: 'Item', default: null },
    /** Decided from the first bytes of the file. */
    type: { type: String, enum: photos.types, required: true },
    data: { type: Buffer, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

schema.index({ owner: 1, item: 1, createdAt: -1 })
schema.index({ item: 1 })
schema.index({ size: 1 })

export const Photo = model('Photo', schema)
