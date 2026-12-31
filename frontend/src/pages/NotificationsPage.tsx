import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '../components/Button.tsx'
import { FormError } from '../components/FormError.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { api } from '../lib/api.ts'
import { useAction } from '../lib/form.ts'
import { formatDay, formatRelativeDay } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { noticeTarget } from '../lib/notices.ts'
import { useMyClaims, useNotices, useUser } from '../lib/queries.ts'
import { useTitle } from '../lib/useTitle.ts'

export function NotificationsPage() {
  useTitle(t.notifications.title)
  const notices = useNotices()
  const claims = useMyClaims()
  const role = useUser()?.role
  const client = useQueryClient()
  const { busy, failure, run } = useAction()
  const rows = notices.data?.pages.flatMap((page) => page.items) ?? []
  const unread = notices.data?.pages[0]?.unread ?? 0

  /** Marks the named ones as read, or all of them. */
  async function read(ids?: string[]) {
    await api('/me/notifications/read', { method: 'POST', body: ids ? { ids } : {} })
    await client.invalidateQueries({ queryKey: ['notifications'] })
  }

  return (
    <>
      <PageHeader title={t.notifications.title} back="/mine" />
      {!notices.data ? (
        notices.error ? (
          <ErrorState error={notices.error} busy={notices.isFetching} onRetry={() => void notices.refetch()} />
        ) : (
          <Loading />
        )
      ) : rows.length === 0 ? (
        <EmptyState title={t.notifications.empty} hint={t.notifications.emptyHint} />
      ) : (
        <div className="mx-auto w-full max-w-2xl px-4 pb-8">
          {unread > 0 && (
            <Button variant="text" busy={busy} onClick={() => void run(() => read())}>
              {t.notifications.readAll}
            </Button>
          )}
          <FormError error={failure} />
          <ul className="border-b border-line">
            {rows.map((notice) => (
              <li key={notice.id} className="border-t border-line">
                <Link
                  to={noticeTarget(notice, claims.data, role)}
                  // Going there does not wait for this; if it fails the notification stays new.
                  onClick={() => void (notice.read || read([notice.id]).catch(() => undefined))}
                  className="block min-h-11 py-3 hover:bg-wash"
                >
                  <span className={`block ${notice.read ? '' : 'font-bold'}`}>
                    {t.notifications.types[notice.type](notice.ref)}
                  </span>
                  <span className="block text-sm text-soft">
                    {!notice.read && <span className="font-bold text-accent">{t.notifications.new} </span>}
                    <time dateTime={notice.createdAt} title={formatDay(notice.createdAt)}>
                      {formatRelativeDay(notice.createdAt)}
                    </time>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {notices.hasNextPage && (
            <div className="mt-4 text-center">
              <Button
                variant="line"
                inline
                busy={notices.isFetchingNextPage}
                onClick={() => void notices.fetchNextPage()}
              >
                {t.browse.more}
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
