import { endSession, getToken } from './session.ts'
import { watched } from './waking.ts'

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
  /** Sent as JSON, except a `Blob`, which is sent as it is. */
  body?: unknown
  token?: string
  signal?: AbortSignal
}

type ErrorBody = { error?: { code?: string; fields?: Record<string, string> } }

interface Page<Row> {
  items: Row[]
  nextCursor: string | null
}

/** Every row of one person's list, which is short. It stops after `maxPages` whatever the API says. */
export async function allPages<Row>(path: string, signal?: AbortSignal, maxPages = 10): Promise<Row[]> {
  const rows: Row[] = []
  let cursor: string | null = null
  for (let page = 0; page < maxPages; page++) {
    const query: string = cursor ? `?${new URLSearchParams({ cursor })}` : ''
    const answer: Page<Row> = await api<Page<Row>>(`${path}${query}`, { signal })
    rows.push(...answer.items)
    cursor = answer.nextCursor
    if (!cursor) break
  }
  return rows
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { method = 'GET', body, signal } = options
  const token = options.token ?? getToken() ?? undefined
  const headers = new Headers()
  const file = body instanceof Blob
  if (body !== undefined) headers.set('Content-Type', file ? body.type : 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    const request = fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : file ? body : JSON.stringify(body),
      signal,
      // What one person is sent, such as a pickup code, is not left in the browser's own cache.
      cache: token ? 'no-store' : undefined,
    })
    response = await watched(request)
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
  if ((code === 'UNAUTHENTICATED' || code === 'BANNED') && token !== undefined && token === getToken()) {
    endSession(code === 'BANNED' ? 'banned' : 'expired')
    // What anyone may read is asked for again as a visitor, so a public page still shows.
    if (method === 'GET') return api<T>(path, { signal })
  }
  throw new ApiError(response.status, code, fields)
}
