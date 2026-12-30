import express from 'express'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { createApp } from '../src/app.ts'
import { AppError } from '../src/errors.ts'
import { errorHandler } from '../src/middleware/errorHandler.ts'

const app = createApp({ CORS_ORIGINS: [] })

function throwing(error: unknown) {
  return express()
    .get('/', () => {
      throw error
    })
    .use(errorHandler)
}

describe('error responses', () => {
  it('answers an unknown route with NOT_FOUND', async () => {
    const res = await request(app).get('/api/nowhere')

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', fields: {} } })
  })

  it('answers a broken JSON body with BAD_REQUEST', async () => {
    const res = await request(app).post('/api/health').type('json').send('{"a":')

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: { code: 'BAD_REQUEST', fields: {} } })
  })

  it('answers an oversized body with PAYLOAD_TOO_LARGE', async () => {
    const res = await request(app)
      .post('/api/health')
      .send({ text: 'x'.repeat(200_000) })

    expect(res.status).toBe(413)
    expect(res.body).toEqual({ error: { code: 'PAYLOAD_TOO_LARGE', fields: {} } })
  })

  it('passes on the status and code of an AppError', async () => {
    const res = await request(throwing(new AppError(409, 'CLAIM_LIMIT'))).get('/')

    expect(res.status).toBe(409)
    expect(res.body).toEqual({ error: { code: 'CLAIM_LIMIT', fields: {} } })
  })

  it('names the fields that failed validation', async () => {
    const invalid = z.object({ title: z.string() }).safeParse({}).error
    const res = await request(throwing(invalid)).get('/')

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: { code: 'VALIDATION', fields: { title: 'invalid_type' } } })
  })

  it('hides the details of an unexpected error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await request(throwing(new Error('secret detail'))).get('/')

    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: { code: 'INTERNAL', fields: {} } })
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
  })
})
