// Who is signed in. The token is kept in the browser; the person is asked for with `useUser`.
import { useSyncExternalStore } from 'react'

const key = 'token'
const listeners = new Set<() => void>()

/** Storage can be switched off, which signs the person out at each reload but breaks nothing. */
function stored(): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

let token = stored()

function set(next: string | null) {
  if (next === token) return
  token = next
  try {
    if (next) localStorage.setItem(key, next)
    else localStorage.removeItem(key)
  } catch {
    // Kept in memory only.
  }
  for (const listener of listeners) listener()
}

/** Why the API ended the session, to be said to the person. Null when they chose it themselves. */
export type Ended = 'expired' | 'banned'
let ended: Ended | null = null

function end(next: string | null, why: Ended | null) {
  ended = why
  set(next)
  // A reason can change while the token stays the same.
  for (const listener of reasonListeners) listener()
}

const reasonListeners = new Set<() => void>()

export const getToken = () => token
export const signIn = (next: string) => end(next, null)
export const signOut = () => end(null, null)
export const endSession = (why: Ended) => end(null, why)
export const clearEnded = () => end(token, null)

const onReason = (listener: () => void) => {
  reasonListeners.add(listener)
  return () => void reasonListeners.delete(listener)
}
export const useEnded = () => useSyncExternalStore(onReason, () => ended)

export function onSessionChange(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

// Signing in or out in another tab counts here too.
globalThis.addEventListener?.('storage', (event) => {
  if (event.key === key || event.key === null) set(stored())
})

export const useToken = () => useSyncExternalStore(onSessionChange, getToken)
