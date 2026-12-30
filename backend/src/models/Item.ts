import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { categoryKeys, locationKeys } from '../config/rules.ts'
import { itemStatuses, itemTypes } from './statuses.ts'

const schema = new Schema(
  {
    ref: { type: String, required: true, unique: true },
    type: { type: String, enum: itemTypes, required: true },
    status: { type: String, enum: itemStatuses, required: true },
    /** Null for a walk-in: a finder with no account. */
    reporter: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    /** The staff member who logged a walk-in. */
    loggedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    category: { type: String, enum: categoryKeys, required: true },
    campus: { type: String, required: true },
    location: { type: String, enum: locationKeys, required: true },
    /** Found items only: the desk that holds, or will hold, the item. */
    desk: { type: Schema.Types.ObjectId, ref: 'Desk', default: null },
    title: { type: String, required: true },
    /** Public for lost items, private for found items. */
    description: { type: String, default: '' },
    photo: { type: Schema.Types.ObjectId, ref: 'Photo', default: null },
    /** The day it was found or lost, at midnight UTC. */
    date: { type: Date, required: true },

    // Private.
    /** Found: where exactly it was picked up. */
    exactSpot: { type: String, default: '' },
    /** Lost: what only the owner would know. */
    details: {
      contents: { type: String, default: '' },
      marks: { type: String, default: '' },
      lastSpot: { type: String, default: '' },
    },
    /** Found: what staff recorded at check-in. */
    privateMarks: { type: String, default: '' },

    /** Lost only. */
    reward: { type: Number, default: null },
    /** Lost only: when the owner last changed what the report says. The reward does not count. */
    editedAt: { type: Date, default: null },
    /** When staff checked it in and it became public. */
    listedAt: { type: Date, default: null },
    /** When an item not yet handed in expires. */
    expiresAt: { type: Date, default: null },
    /** Raised on every claim, so that a claim and an approval cannot both win. */
    claimSeq: { type: Number, default: 0 },
  },
  { timestamps: true },
)

schema.index({ type: 1, status: 1, date: -1, _id: -1 })
schema.index({ reporter: 1, date: -1, _id: -1 })
schema.index({ desk: 1, status: 1 })

export const Item = model('Item', schema)
export type ItemDoc = HydratedDocument<InferSchemaType<typeof schema>>
