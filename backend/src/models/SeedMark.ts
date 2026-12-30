import { model, Schema } from 'mongoose'

/**
 * Written only by the demo seed. A database without it is never cleared, so a real one
 * stays safe even if someone turns demo mode on for it.
 */
const schema = new Schema({
  _id: { type: String, required: true },
  /** The campus day the data was made for, or null if seeding did not finish. */
  day: { type: String, default: null },
})

export const SeedMark = model('SeedMark', schema)
