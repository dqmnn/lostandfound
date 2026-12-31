import { useCallback, useEffect, useRef } from 'react'
import { useBlocker } from 'react-router-dom'
import { getToken } from './session.ts'

/**
 * Warns before what was typed would be lost: on closing or reloading the tab, and on moving to
 * another page of the app. `touched` marks the form as changed; `saved` lets the person go.
 */
export function useUnsavedWarning() {
  const dirty = useRef(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      // Someone signed out keeps nothing, so is not asked.
      dirty.current && getToken() !== null && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  const touched = useCallback(() => void (dirty.current = true), [])
  const saved = useCallback(() => void (dirty.current = false), [])
  return { blocker, touched, saved }
}
