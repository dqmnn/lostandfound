import { ApiError } from './api.ts'
import { t } from './i18n/index.ts'

/** What to tell the person about a failed request. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return t.errors.INTERNAL
  if (error.code === 'WRONG_CODE') return t.errors.WRONG_CODE(Number(error.fields.triesLeft ?? 0))
  const known = (t.errors as Record<string, string | ((n: number) => string)>)[error.code]
  return typeof known === 'string' ? known : t.errors.INTERNAL
}

/** A request that got no clear answer may or may not have gone through. */
export const unclear = (error: unknown) => !(error instanceof ApiError) || error.status === 0 || error.status >= 500
