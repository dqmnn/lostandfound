import { Outlet } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { useMe } from '../lib/queries.ts'
import type { Role } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'
import { ButtonLink } from './Button.tsx'
import { EmptyState, ErrorState, Loading } from './States.tsx'
import { WakingNotice } from './WakingNotice.tsx'

function NotAllowed({ title, hint }: { title: string; hint: string }) {
  useTitle(title)
  return <EmptyState as="h1" title={title} hint={hint} action={<ButtonLink to="/">{t.item.browseInstead}</ButtonLink>} />
}

/** Pages for some roles only, inside `RequireUser`. The API is what really guards them. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const me = useMe()
  if (!me.data) {
    return (
      <>
        <WakingNotice />
        {me.error ? <ErrorState error={me.error} busy={me.isFetching} onRetry={() => void me.refetch()} /> : <Loading />}
      </>
    )
  }
  if (roles.includes(me.data.role)) return <Outlet />
  return roles.includes('staff') ? (
    <NotAllowed title={t.desk.staffOnly} hint={t.desk.staffOnlyHint} />
  ) : (
    <NotAllowed title={t.desk.adminOnly} hint={t.desk.adminOnlyHint} />
  )
}
