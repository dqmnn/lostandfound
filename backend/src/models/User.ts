import { model, Schema, type HydratedDocument, type InferSchemaType } from 'mongoose'
import { roles } from './statuses.ts'

const schema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, default: null },
    role: { type: String, enum: roles, default: 'user' },
    /** Set for staff: the one desk they work at. */
    desk: { type: Schema.Types.ObjectId, ref: 'Desk', default: null },
    banned: { type: Boolean, default: false },
    /** A shared account of the public demo. */
    demo: { type: Boolean, default: false },
    /** Registered on the public demo, where anyone can sign in as an admin. */
    contactHidden: { type: Boolean, default: false },
    /** Raised on every claim, so that one person's simultaneous claims queue up. */
    claimSeq: { type: Number, default: 0 },
  },
  { timestamps: true },
)

export const User = model('User', schema)
export type UserDoc = HydratedDocument<InferSchemaType<typeof schema>>
