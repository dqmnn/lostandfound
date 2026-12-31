import { ButtonLink } from '../components/Button.tsx'
import { EmptyState } from '../components/States.tsx'
import { t } from '../lib/i18n/index.ts'
import { useTitle } from '../lib/useTitle.ts'

export function NotFoundPage() {
  useTitle(t.notFound.title)
  return (
    <EmptyState
      as="h1"
      title={t.notFound.title}
      hint={t.notFound.hint}
      action={<ButtonLink to="/">{t.notFound.home}</ButtonLink>}
    />
  )
}
