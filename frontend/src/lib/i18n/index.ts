import { en } from './en.ts'
import { sw } from './sw.ts'

export type { NextFacts } from './en.ts'

/** All visible text. Every other language must match the shape of the English one. */
export type Dictionary = typeof en

export type Language = 'en' | 'sw'

const dictionaries: Record<Language, Dictionary> = { en, sw }

export const language: Language = 'en'
export const t: Dictionary = dictionaries[language]
