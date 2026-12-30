import { model, Schema } from 'mongoose'
import { reference } from '../config/rules.ts'

const schema = new Schema({
  _id: { type: String, required: true },
  seq: { type: Number, required: true },
})

export const Counter = model('Counter', schema)

/** The next item reference. A request that then fails leaves a gap, which is harmless. */
export async function nextReference(): Promise<string> {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'item' },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  )
  return `${reference.prefix}-${String(counter.seq).padStart(reference.digits, '0')}`
}
