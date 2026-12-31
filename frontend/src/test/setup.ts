import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// `npm run check` runs everything at once, and a first render can then take over the default
// second. A wait still ends as soon as what it waits for is there.
configure({ asyncUtilTimeout: 4000 })

// Tests of plain functions run without a page, which saves each of them starting jsdom.
const page = typeof document !== 'undefined'

afterEach(() => {
  if (!page) return
  cleanup()
  localStorage.clear()
})

// jsdom has no modal dialogs. The browser test checks the real ones.
if (page && !('showModal' in HTMLDialogElement.prototype)) {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true
    },
    close(this: HTMLDialogElement) {
      this.open = false
    },
  })
}

// jsdom cannot scroll, and says so loudly each time the router puts a page back where it was.
if (page) window.scrollTo = () => {}
