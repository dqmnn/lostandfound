// The code that a pickup QR carries after `#`. It is taken out of the address before the router,
// or anything else, can copy it, and is then kept in memory only.
import { useSyncExternalStore } from 'react'
import { getToken, onSessionChange } from './session.ts'

let held: { ref: string; code: string } | null = null
let dropped = false
const listeners = new Set<() => void>()

function hold(next: typeof held) {
  if (next === held) return
  held = next
  for (const listener of listeners) listener()
}

function take() {
  const code = /^#code=(.*)$/.exec(window.location.hash)?.[1]
  if (code === undefined) return
  const { pathname, search } = window.location
  window.history.replaceState(window.history.state, '', `${pathname}${search}`)
  const ref = /^\/desk\/items\/([^/]+)$/.exec(pathname)?.[1]
  if (!ref || !/^\d+$/.test(code)) return
  // Signing in comes first, and a code is not carried across it.
  if (getToken()) hold({ ref, code })
  else dropped = true
}

/** To be called once, before the router is made, so that this listens ahead of it. */
export function watchForScans() {
  take()
  window.addEventListener('popstate', take)
  // A code is for the person who scanned it: it goes when the session changes.
  onSessionChange(() => {
    dropped = !getToken() && held !== null
    hold(null)
  })
}

/** Whether a scanned code was let go for want of a session. */
export const mustScanAgain = () => dropped

export const forgetScan = () => hold(null)

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The code scanned for this item, until it is taken. */
export const useScanned = (ref: string) => useSyncExternalStore(subscribe, () => (held?.ref === ref ? held.code : null))
