import { en } from './en.ts'

export type { NextFacts } from './en.ts'

/** All visible text. Every other language must match the shape of the English one. */
export type Dictionary = typeof en

export type Language = 'en'

const dictionaries: Record<Language, Dictionary> = { en }

export const language: Language = 'en'
export const t: Dictionary = dictionaries[language]
