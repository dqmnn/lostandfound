/** Puts the focus on what the page is about, without scrolling. */
export function focusContent() {
  const target = document.querySelector<HTMLElement>('[data-content]') ?? document.getElementById('content')
  target?.focus({ preventScroll: true })
}

/** After an action has taken away the button that was pressed, so that the focus is not lost. */
export function keepFocus() {
  requestAnimationFrame(() => {
    if (document.activeElement === document.body) focusContent()
  })
}
