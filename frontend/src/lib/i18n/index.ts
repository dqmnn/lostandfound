import { en } from './en.ts'
import { sw } from './sw.ts'

export type { NextFacts } from './en.ts'

/** All visible text. Every other language must match the shape of the English one. */
export type Dictionary = typeof en

export type Language = 'en' | 'sw'

/** Each language by its own name, which is the same whatever is being read. */
export const languageNames: Record<Language, string> = { en: 'English', sw: 'Kiswahili' }

const dictionaries: Record<Language, Dictionary> = { en, sw }
const key = 'language'

/** What was chosen on this device; else Swahili for a browser set to it, and English for any other. */
function preferred(): Language {
  // Outside a browser, as in the tests of plain functions, the machine's language does not count.
  if (typeof window === 'undefined') return 'en'
  try {
    const chosen = localStorage.getItem(key)
    if (chosen === 'en' || chosen === 'sw') return chosen
  } catch {
    // Storage can be switched off.
  }
  return /^sw\b/i.test(window.navigator.language) ? 'sw' : 'en'
}

export const language: Language = preferred()
export const t: Dictionary = dictionaries[language]

if (typeof document !== 'undefined') document.documentElement.lang = language

/**
 * The words are read as the app loads, so a new choice loads the page again at the same address.
 * It is stored only as the page goes: a half-written form asks first, and whoever stays keeps the
 * language they were writing in.
 */
export function chooseLanguage(next: Language) {
  const remember = () => {
    try {
      localStorage.setItem(key, next)
    } catch {
      // Without storage the choice cannot outlast the reload.
    }
  }
  const stayed = () => window.removeEventListener('pagehide', remember)
  window.addEventListener('pagehide', remember, { once: true })
  window.addEventListener('pointerdown', stayed, { once: true, capture: true })
  window.addEventListener('keydown', stayed, { once: true, capture: true })
  window.location.reload()
}
