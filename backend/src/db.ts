import mongoose, { type ClientSession } from 'mongoose'
import './models/index.ts'

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 })
  // Collections and indexes must exist before the first transaction relies on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
}

/**
 * Runs the work in a transaction. MongoDB may run it again after a conflict,
 * so the callback touches nothing but the database.
 */
export async function transaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession()
  try {
    return await session.withTransaction(() => work(session))
  } finally {
    await session.endSession()
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect()
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected
}
