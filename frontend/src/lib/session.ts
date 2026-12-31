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

export const getToken = () => token
export const signIn = (next: string) => set(next)
export const signOut = () => set(null)

export function onSessionChange(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

// Signing in or out in another tab counts here too.
globalThis.addEventListener?.('storage', (event) => {
  if (event.key === key || event.key === null) set(stored())
})

export const useToken = () => useSyncExternalStore(onSessionChange, getToken)
