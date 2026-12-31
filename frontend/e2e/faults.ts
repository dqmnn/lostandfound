import type { Page } from '@playwright/test'

/** What sticks out to the side, and what is too small to press. */
export const faults = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    const named = (el: Element) => `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`
    const small = [...document.querySelectorAll('a[href], button, input:not([type=checkbox]), select')]
      .filter((el) => {
        const box = el.getBoundingClientRect()
        // The skip link is off the screen until it has the focus.
        return box.width > 1 && (box.width < 43.5 || box.height < 43.5)
      })
      .map(named)
    return { sideways: root.scrollWidth > root.clientWidth, small }
  })
