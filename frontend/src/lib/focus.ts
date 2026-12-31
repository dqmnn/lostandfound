import { useEffect, useRef } from 'react'

/** Puts the focus on what the page is about, without scrolling. */
export function focusContent() {
  const target = document.querySelector<HTMLElement>('[data-content]') ?? document.getElementById('content')
  target?.focus({ preventScroll: true })
}

function keepFocus() {
  requestAnimationFrame(() => {
    if (document.activeElement === document.body) focusContent()
  })
}

/**
 * For a control whose action can take it off the page, so that the focus is not lost with it.
 * Call the returned function when the action starts.
 */
export function useKeepFocus() {
  const acted = useRef(false)
  // Run once the control has gone, however long the page took to hear of the change.
  useEffect(
    () => () => {
      if (acted.current) keepFocus()
    },
    [],
  )
  return () => void (acted.current = true)
}
