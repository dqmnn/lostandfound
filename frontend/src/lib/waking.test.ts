// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const minute = 60_000

/** Each test has a page of its own, where nothing has been asked yet. */
async function newPage() {
  vi.resetModules()
  const { mayBeStarting, watched } = await import('./waking.ts')
  const { retry } = await import('./retry.ts')
  const { ApiError } = await import('./api.ts')
  const ask = () => {
    let answer!: (status: number) => void
    let fail!: () => void
    const request = watched(
      new Promise<Response>((resolve, reject) => {
        answer = (status) => resolve(new Response(null, { status }))
        fail = () => reject(new TypeError('Failed to fetch'))
      }),
    ).catch(() => undefined)
    return { answer: (status = 200) => (answer(status), request), fail: () => (fail(), request) }
  }
  const again = (failures: number, status: number) => retry(failures, new ApiError(status, 'X'))
  return { ask, again, mayBeStarting }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('waiting for an API that starts', () => {
  it('is noticed after four seconds, and over with an answer', async () => {
    const { ask, mayBeStarting } = await newPage()
    const request = ask()
    vi.advanceTimersByTime(3_900)
    expect(mayBeStarting()).toBe(false)
    vi.advanceTimersByTime(200)
    expect(mayBeStarting()).toBe(true)
    await request.answer()
    expect(mayBeStarting()).toBe(false)
  })

  it('is not suspected of an API that answered a short while ago', async () => {
    const { ask, mayBeStarting } = await newPage()
    await ask().answer(404)
    vi.advanceTimersByTime(5 * minute)
    const slow = ask()
    vi.advanceTimersByTime(30_000)
    expect(mayBeStarting()).toBe(false)
    await slow.answer()

    vi.advanceTimersByTime(20 * minute)
    ask()
    vi.advanceTimersByTime(5_000)
    expect(mayBeStarting()).toBe(true)
  })

  it('is not suspected when requests fail at once, as without a connection', async () => {
    const { ask, again, mayBeStarting } = await newPage()
    await ask().fail()
    expect(again(0, 0)).toBe(true)
    vi.advanceTimersByTime(1_000)
    await ask().fail()
    expect(again(1, 0)).toBe(false)
    vi.advanceTimersByTime(3_500)
    expect(mayBeStarting()).toBe(false)
  })

  it('asks again while it goes on, until it is given up', async () => {
    const { ask, again, mayBeStarting } = await newPage()
    let request = ask()
    vi.advanceTimersByTime(10_000)
    await request.answer(502)
    expect(again(1, 502)).toBe(true)
    expect(again(1, 500)).toBe(false)
    expect(again(0, 404)).toBe(false)

    // The next try goes on with the same wait.
    vi.advanceTimersByTime(3_000)
    request = ask()
    vi.advanceTimersByTime(3_000)
    expect(mayBeStarting()).toBe(true)
    vi.advanceTimersByTime(2 * minute)
    await request.fail()
    expect(again(5, 0)).toBe(false)
  })

  it('ends a little after nothing is asked any more', async () => {
    const { ask, mayBeStarting } = await newPage()
    const request = ask()
    vi.advanceTimersByTime(10_000)
    await request.fail()
    expect(mayBeStarting()).toBe(true)
    vi.advanceTimersByTime(5_100)
    expect(mayBeStarting()).toBe(false)
  })
})
