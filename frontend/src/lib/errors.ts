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

/** Whether a desk action was refused because things are no longer as they were on screen. */
export const overtaken = (error: unknown) =>
  unclear(error) || (error instanceof ApiError && (error.status === 409 || error.status === 404))

/** What to say once the page has been read again after such a refusal. */
export function overtakenMessage(error: unknown): string {
  if (unclear(error)) return t.desk.unsure
  const code = (error as ApiError).code
  const moved = ['INVALID_STATE', 'ITEM_NOT_AVAILABLE', 'NOT_FOUND'].includes(code)
  return moved ? t.desk.changed : errorMessage(error)
}
