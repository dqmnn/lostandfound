import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { afterAll, beforeAll, inject } from 'vitest'
import { connectDatabase, disconnectDatabase } from '../src/db.ts'

/** Gives the calling test file an empty database of its own, and drops it afterwards. */
export function useTestDatabase(): void {
  beforeAll(async () => {
    const uri = new URL(inject('mongoUri'))
    uri.pathname = `/test-${randomUUID()}`
    await connectDatabase(uri.href)
  })

  afterAll(async () => {
    await mongoose.connection.dropDatabase()
    await disconnectDatabase()
  })
}
