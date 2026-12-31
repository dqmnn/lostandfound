import { describe, expect, it } from 'vitest'
import { loadEnv } from '../src/config/env.ts'
import { auth } from '../src/config/rules.ts'

const secret = 'x'.repeat(auth.jwtSecretMin)
const required = { MONGO_URI: 'mongodb://127.0.0.1/app', JWT_SECRET: secret }

describe('loadEnv', () => {
  it('fills in the defaults, listening on this computer only', () => {
    expect(loadEnv(required)).toEqual({
      JWT_SECRET: secret,
      DEMO_MODE: false,
      TRUST_PROXY: 0,
      MONGO_URI: 'mongodb://127.0.0.1/app',
      HOST: '127.0.0.1',
      PORT: 5000,
      CORS_ORIGINS: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    })
  })

  it('splits the list of allowed origins', () => {
    const env = loadEnv({ ...required, CORS_ORIGINS: 'https://a.test, https://b.test' })

    expect(env.CORS_ORIGINS).toEqual(['https://a.test', 'https://b.test'])
  })

  it('refuses a short signing secret', () => {
    const short = 'x'.repeat(auth.jwtSecretMin - 1)

    expect(() => loadEnv({ ...required, JWT_SECRET: short })).toThrow('JWT_SECRET')
    expect(() => loadEnv({ MONGO_URI: required.MONGO_URI })).toThrow('JWT_SECRET')
  })

  it('names what is wrong without repeating the value', () => {
    const load = () => loadEnv({ ...required, MONGO_URI: 'hunter2', PORT: 'abc' })

    expect(load).toThrow('MONGO_URI, PORT')
    expect(load).not.toThrow('hunter2')
  })
})
