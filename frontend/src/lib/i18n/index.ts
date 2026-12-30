import { en } from './en.ts'

/** All visible text. Every other language must match the shape of the English one. */
export type Dictionary = typeof en

export const t: Dictionary = en
