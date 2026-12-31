import type { ReactNode } from 'react'
import { errorMessage } from '../lib/errors.ts'

/** What went wrong with sending the whole form. `children` offers a way on. */
export function FormError({ error, children }: { error: unknown; children?: ReactNode }) {
  if (!error) return null
  return (
    <div role="alert" className="mt-4 font-semibold text-red">
      <p>{errorMessage(error)}</p>
      {children}
    </div>
  )
}
