// Notices that the API is starting up. Its free host stops it when nobody has used it for a while,
// and then holds the first request until it runs again, for up to a minute.
import { useSyncExternalStore } from 'react'

/** How long the API has kept someone waiting: starting up, longer than usual, or not answering. */
export type Waking = 'starting' | 'slow' | 'silent'

const stages: [Waking, number][] = [
  ['starting', 4_000],
  ['slow', 60_000],
  ['silent', 120_000],
]
/** The host waits 15 minutes. After an answer more recent than this, a slow request is only slow. */
const awakeForMs = 10 * 60_000
/** Between two tries, or two pages, the same wait goes on. */
const pauseMs = 5_000

let stage: Waking | null = null
let open = 0
let answeredAt = -Infinity
let clock: ReturnType<typeof setTimeout>[] = []
let pause: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function show(next: Waking | null) {
  if (next === stage) return
  stage = next
  for (const listener of listeners) listener()
}

function stop() {
  clearTimeout(pause)
  clock.forEach(clearTimeout)
  clock = []
  show(null)
}

function start() {
  // With nothing under way the request failed at once, which is no sign of an API that starts.
  clock = stages.map(([next, after]) => setTimeout(() => (open || stage) && show(next), after))
}

/** What a host says for an API that is not there, and the API while its database is not. */
export const notThere = (status: number) => status === 0 || (status >= 502 && status <= 504)

/** Keeps count of a request to the API. */
export async function watched(request: Promise<Response>): Promise<Response> {
  clearTimeout(pause)
  open++
  if (!clock.length && Date.now() - answeredAt > awakeForMs) start()
  try {
    const response = await request
    if (!notThere(response.status)) {
      answeredAt = Date.now()
      stop()
    }
    return response
  } finally {
    open--
    // Once it has given up, the page says so itself.
    if (!open && stage === 'silent') stop()
    else if (!open && clock.length) pause = setTimeout(stop, pauseMs)
  }
}

/** Whether a request that failed is worth sending again, because the API may only be starting. */
export const mayBeStarting = () => stage === 'starting' || stage === 'slow'

/** Counts the wait from now, for someone who tries again. */
export function waitAgain() {
  stop()
  start()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useWaking = () => useSyncExternalStore(subscribe, () => stage)
