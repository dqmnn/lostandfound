import mongoose from 'mongoose'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app.ts'
import { useTestDatabase } from './db.ts'

const app = createApp({ CORS_ORIGINS: ['http://allowed.test'] })

describe('with a database', () => {
  useTestDatabase()

  it('reports healthy', async () => {
    const res = await request(app).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })

  it('can run a transaction, so the test database is a replica set', async () => {
    const things = mongoose.connection.collection('things')
    await things.insertOne({ name: 'kept' })

    const session = await mongoose.startSession()
    session.startTransaction()
    await things.insertOne({ name: 'undone' }, { session })
    await session.abortTransaction()
    await session.endSession()

    expect(await things.countDocuments()).toBe(1)
  })

  it('allows only listed web origins', async () => {
    const allowed = await request(app).get('/api/health').set('Origin', 'http://allowed.test')
    const other = await request(app).get('/api/health').set('Origin', 'http://other.test')

    expect(allowed.headers['access-control-allow-origin']).toBe('http://allowed.test')
    expect(other.headers['access-control-allow-origin']).toBeUndefined()
  })
})

describe('without a database', () => {
  it('reports the database as unavailable', async () => {
    const res = await request(app).get('/api/health')

    expect(res.status).toBe(503)
    expect(res.body).toEqual({ error: { code: 'DB_UNAVAILABLE', fields: {} } })
  })
})
