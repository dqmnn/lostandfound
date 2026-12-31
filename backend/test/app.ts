import type { Express } from 'express'
import { createApp } from '../src/app.ts'
import { auth } from '../src/config/rules.ts'

export const secret = 'test-only-'.padEnd(auth.jwtSecretMin, 'x')

/** A new app, with rate limit counts of its own. */
export function testApp(config: Partial<Parameters<typeof createApp>[0]> = {}): Express {
  return createApp({ CORS_ORIGINS: [], JWT_SECRET: secret, DEMO_MODE: false, TRUST_PROXY: 0, ...config })
}
