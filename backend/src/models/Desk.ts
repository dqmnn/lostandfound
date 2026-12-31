import { model, Schema } from 'mongoose'

const schema = new Schema(
  {
    /** The campus key. */
    campus: { type: String, required: true },
    name: { type: String, required: true },
    place: { type: String, required: true },
    /** Days are 1 (Monday) to 7; times are HH:MM. The web app turns them into words. */
    hours: {
      days: { type: [Number], required: true },
      open: { type: String, required: true },
      close: { type: String, required: true },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

export const Desk = model('Desk', schema)
