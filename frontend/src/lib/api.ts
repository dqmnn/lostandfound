import { getToken, signOut } from './session.ts'

export const baseUrl: string = import.meta.env.VITE_API_URL ?? '/api'

/** A failed request. `code` is the API's error code, or `NETWORK` if there was no answer. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Record<string, string>

  constructor(status: number, code: string, fields: Record<string, string> = {}) {
    super(code)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  token?: string
  signal?: AbortSignal
}

type ErrorBody = { error?: { code?: string; fields?: Record<string, string> } }

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { method = 'GET', body, signal } = options
  const token = options.token ?? getToken() ?? undefined
  const headers = new Headers()
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    // A cancelled request is not a network failure.
    if (signal?.aborted) throw error
    throw new ApiError(0, 'NETWORK')
  }

  if (response.status === 204) return undefined as T

  const data: unknown = await response.json().catch(() => undefined)
  if (response.ok && data !== undefined) return data as T

  const { code = 'INTERNAL', fields } = (data as ErrorBody | undefined)?.error ?? {}
  // The token is no longer good. A newer one, from signing in meanwhile, is left alone.
  if (code === 'UNAUTHENTICATED' && token === getToken()) signOut()
  throw new ApiError(response.status, code, fields)
}
