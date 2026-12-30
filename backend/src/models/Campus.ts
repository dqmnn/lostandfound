import { model, Schema } from 'mongoose'
import { locationKeys } from '../config/rules.ts'

const schema = new Schema({
  key: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  locations: { type: [{ type: String, enum: locationKeys }], required: true },
})

export const Campus = model('Campus', schema)
