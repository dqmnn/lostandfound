import { Button } from '../components/Button.tsx'
import { EmptyState } from '../components/States.tsx'
import { t } from '../lib/i18n/index.ts'
import { useTitle } from '../lib/useTitle.ts'

/** Shown in place of a page that failed to draw. */
export function CrashPage() {
  useTitle(t.crashed.title)
  return (
    <EmptyState
      as="h1"
      title={t.crashed.title}
      hint={t.crashed.hint}
      action={<Button onClick={() => location.reload()}>{t.crashed.reload}</Button>}
    />
  )
}
