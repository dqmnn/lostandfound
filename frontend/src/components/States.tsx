import type { ReactNode } from 'react'
import { errorMessage } from '../lib/errors.ts'
import { t } from '../lib/i18n/index.ts'
import { Button } from './Button.tsx'

interface EmptyProps {
  title: string
  /** What to do first. */
  hint: string
  action?: ReactNode
  as?: 'h1' | 'h2' | 'p'
}

export function EmptyState({ title, hint, action, as: Heading = 'h2' }: EmptyProps) {
  return (
    <div className="mx-auto max-w-sm px-4 py-12 text-center">
      <Heading className="text-heading font-bold">{title}</Heading>
      {hint && <p className="mt-2 text-soft">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** A failed request: what went wrong, what to do, and a way to try again. */
export function ErrorState({ error, onRetry, busy }: { error: unknown; onRetry: () => void; busy?: boolean }) {
  return (
    <div className="mx-auto max-w-sm px-4 py-8 text-center">
      <p role="alert" className="font-semibold text-red">
        {errorMessage(error)}
      </p>
      <div className="mt-3">
        <Button variant="line" inline busy={busy ?? false} onClick={onRetry}>
          {t.retry}
        </Button>
      </div>
    </div>
  )
}

/** Holds the shape of what is coming. `children` are grey blocks, which screen readers skip. */
export function Loading({ children }: { children?: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{t.loading}</span>
      <div aria-hidden className="animate-pulse">
        {children ?? <p className="px-4 py-8 text-center text-soft">{t.loading}</p>}
      </div>
    </div>
  )
}
