import { ApiError } from './api.ts'
import { mayBeStarting, notThere } from './waking.ts'

/**
 * An answer from the API will not change on a second try; a lost connection might. While the API
 * may only be starting, it is asked until the wait is given up.
 */
export function retry(failures: number, error: Error): boolean {
  if (error instanceof ApiError && error.status > 0 && error.status < 500) return false
  return failures < 1 || (error instanceof ApiError && notThere(error.status) && mayBeStarting())
}

/** Shorter than the pause that ends a wait. */
export const retryDelay = (failures: number) => (failures < 1 ? 1_000 : 3_000)
