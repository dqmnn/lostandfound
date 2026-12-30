// The server's own start in demo mode, against databases it has not seen.
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { describe, expect, inject, it } from 'vitest'
import { loadEnv } from '../src/config/env.ts'
import { startServer } from '../src/server.ts'
import { secret } from './app.ts'

const uriFor = (name: string) => {
  const uri = new URL(inject('mongoUri'))
  uri.pathname = `/${name}`
  return uri.href
}

async function startAndStop(uri: string, demo = true) {
  const env = { MONGO_URI: uri, JWT_SECRET: secret, DEMO_MODE: String(demo), PORT: '0' }
  const stop = await startServer(loadEnv(env))
  await stop()
}

async function look<T>(uri: string, work: (db: mongoose.mongo.Db) => Promise<T>) {
  const connection = await mongoose.createConnection(uri).asPromise()
  try {
    return await work(connection.db!)
  } finally {
    await connection.close()
  }
}

describe('starting in demo mode', () => {
  it('leaves a database with real data alone, even one of another app', async () => {
    for (const collection of ['users', 'somethingelse']) {
      const uri = uriFor(`real-${randomUUID()}`)
      await look(uri, (db) => db.collection(collection).insertOne({ name: 'kept' }))

      await startAndStop(uri)

      await look(uri, async (db) => {
        expect(await db.collection(collection).countDocuments()).toBe(1)
        expect(await db.collection('items').countDocuments()).toBe(0)
        expect(await db.collection('seedmarks').countDocuments()).toBe(0)
        await db.dropDatabase()
      })
    }
  })

  it('never clears a database again once it was used without demo mode', async () => {
    const uri = uriFor(`kept-${randomUUID()}`)
    await startAndStop(uri)
    await startAndStop(uri, false)
    // As if the seed were from another day, which would make a marked database due for a reset.
    await look(uri, async (db) => {
      expect(await db.collection('seedmarks').countDocuments()).toBe(0)
      await db.collection('items').deleteMany({})
    })

    await startAndStop(uri)

    await look(uri, async (db) => {
      expect(await db.collection('items').countDocuments()).toBe(0)
      expect(await db.collection('users').countDocuments()).toBeGreaterThan(0)
      await db.dropDatabase()
    })
  })

  it('seeds an empty one', async () => {
    const uri = uriFor(`empty-${randomUUID()}`)

    await startAndStop(uri)

    await look(uri, async (db) => {
      expect(await db.collection('users').countDocuments({ demo: true })).toBe(3)
      expect(await db.collection('items').countDocuments()).toBeGreaterThan(20)
      await db.dropDatabase()
    })
  })
})
