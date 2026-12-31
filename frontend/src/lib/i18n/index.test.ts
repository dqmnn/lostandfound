import { afterEach, describe, expect, it, vi } from 'vitest'

/** The language the app would load in, on a browser set to `browser`. */
async function loadedOn(browser: string) {
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue(browser)
  vi.resetModules()
  return import('./index.ts')
}

afterEach(() => vi.restoreAllMocks())

describe('the language on a first visit', () => {
  it('is Swahili for a browser set to Swahili, and says so on the page', async () => {
    const { language, t } = await loadedOn('sw-KE')

    expect(language).toBe('sw')
    expect(t.nav.desk).toBe('Dawati')
    expect(document.documentElement.lang).toBe('sw')
  })

  it('is English for any other', async () => {
    expect((await loadedOn('fr-FR')).language).toBe('en')
    expect((await loadedOn('en-KE')).language).toBe('en')
  })

  it('is what was chosen on this device, whatever the browser says', async () => {
    localStorage.setItem('language', 'en')

    expect((await loadedOn('sw')).language).toBe('en')
  })
})
