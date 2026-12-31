// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api.ts'
import { getToken, signIn } from './session.ts'

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)
afterEach(() => fetchMock.mockReset())

describe('api', () => {
  it('sends JSON and the token, and returns the answer', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 1 }))

    await expect(api('/things', { method: 'POST', body: { a: 1 }, token: 'abc' })).resolves.toEqual({ id: 1 })

    const [url, init] = fetchMock.mock.calls[0]!
    const headers = new Headers(init?.headers)
    expect(url).toBe('/api/things')
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe('{"a":1}')
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(headers.get('Authorization')).toBe('Bearer abc')
    expect(init?.cache).toBe('no-store')
  })

  it('returns nothing for an empty answer', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))

    await expect(api('/things')).resolves.toBeUndefined()
  })

  it('throws the error code and fields the API sends', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { code: 'VALIDATION', fields: { title: 'too_small' } } }, { status: 400 }),
    )

    await expect(api('/things')).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION',
      fields: { title: 'too_small' },
    })
  })

  it('treats an answer that is not JSON as a fault', async () => {
    fetchMock.mockResolvedValue(new Response('<!doctype html>'))

    await expect(api('/things')).rejects.toMatchObject({ code: 'INTERNAL' })
  })

  it('reports NETWORK when there is no answer', async () => {
    fetchMock.mockRejectedValue(new TypeError('failed to fetch'))

    await expect(api('/things')).rejects.toMatchObject({ status: 0, code: 'NETWORK' })
  })
})

describe('the session', () => {
  it('sends the token, and signs out when the API no longer accepts it', async () => {
    signIn('abc')
    // A new answer each time, as a real server gives.
    fetchMock.mockImplementation(() =>
      Promise.resolve(Response.json({ error: { code: 'UNAUTHENTICATED' } }, { status: 401 })),
    )

    await expect(api('/auth/me')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })

    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('Authorization')).toBe('Bearer abc')
    expect(getToken()).toBeNull()
    // Asked once more as a visitor, so that what is public still shows.
    expect(new Headers(fetchMock.mock.calls[1]![1]?.headers).has('Authorization')).toBe(false)
  })
})
