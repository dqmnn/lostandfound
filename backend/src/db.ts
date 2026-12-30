import mongoose from 'mongoose'
import './models/index.ts'

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 })
  // Collections and indexes must exist before the first transaction relies on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect()
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected
}
