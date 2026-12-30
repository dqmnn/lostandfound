// Keeps the public demo fresh: seeds an empty database and resets the seeded one once a day.
// Only ever called in demo mode.
import mongoose from 'mongoose'
import { SeedMark } from '../models/SeedMark.ts'
import { seedDemoData } from '../seed.ts'
import { campusDay } from './reports.ts'

export async function hasData(): Promise<boolean> {
  const db = mongoose.connection.db!
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    if (name !== SeedMark.collection.name && (await db.collection(name).findOne({}))) return true
  }
  return false
}

async function wipe() {
  for (const model of Object.values(mongoose.models)) {
    if (model.modelName !== SeedMark.modelName) await model.deleteMany({})
  }
}

/** When seeding fails, the next run of the jobs clears what is there and tries again. */
async function seedOrRetry(now: Date, first?: () => Promise<void>) {
  try {
    await first?.()
    await seedDemoData(now)
  } catch (error) {
    await SeedMark.updateOne({ _id: 'demo' }, { day: null })
    throw error
  }
}

export async function prepareDemo(now = new Date()): Promise<void> {
  const mark = await SeedMark.findById('demo')
  if (!mark) {
    if (await hasData()) {
      console.warn('Demo mode is on, but this database was not made by the demo seed. It is left as it is.')
      return
    }
    await seedOrRetry(now)
    return
  }

  // Claiming the day first means only one run resets, however many ask at once.
  const due = await SeedMark.findOneAndUpdate(
    { _id: 'demo', day: { $ne: campusDay(now) } },
    { day: campusDay(now) },
  )
  if (!due) return
  await seedOrRetry(now, wipe)
}

/**
 * A database that is used without demo mode is a real one from then on, even if the demo seed
 * made it. Without its mark it can never be cleared again.
 */
export async function leaveDemo(): Promise<void> {
  await SeedMark.deleteMany({})
}
