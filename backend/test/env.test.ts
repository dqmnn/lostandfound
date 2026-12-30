import { describe, expect, it } from 'vitest'
import { loadEnv } from '../src/config/env.ts'

describe('loadEnv', () => {
  it('fills in the defaults, listening on this computer only', () => {
    expect(loadEnv({ MONGO_URI: 'mongodb://127.0.0.1/app' })).toEqual({
      MONGO_URI: 'mongodb://127.0.0.1/app',
      HOST: '127.0.0.1',
      PORT: 5000,
      CORS_ORIGINS: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    })
  })

  it('splits the list of allowed origins', () => {
    const env = loadEnv({ MONGO_URI: 'mongodb://x', CORS_ORIGINS: 'https://a.test, https://b.test' })

    expect(env.CORS_ORIGINS).toEqual(['https://a.test', 'https://b.test'])
  })

  it('names what is wrong without repeating the value', () => {
    const load = () => loadEnv({ MONGO_URI: 'hunter2', PORT: 'abc' })

    expect(load).toThrow('MONGO_URI, PORT')
    expect(load).not.toThrow('hunter2')
  })
})
