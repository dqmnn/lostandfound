import { z } from 'zod'
import { auth } from './rules.ts'

const schema = z.object({
  MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(5000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://127.0.0.1:5173')
    .transform((list) => list.split(',').map((origin) => origin.trim()).filter(Boolean)),
  JWT_SECRET: z.string().min(auth.jwtSecretMin),
  DEMO_MODE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  /** How many proxies in front of the API add to X-Forwarded-For. 0 trusts none. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
})

export type Env = z.infer<typeof schema>

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = schema.safeParse(source)
  if (!result.success) {
    // Names the variables only: their values may be secrets.
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))]
    throw new Error(`Missing or invalid environment variables: ${names.join(', ')}. See .env.example.`)
  }
  return result.data
}
