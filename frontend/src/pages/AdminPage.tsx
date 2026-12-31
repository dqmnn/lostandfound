import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DataList, type Row } from '../components/DataList.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { RowLink } from '../components/RowLink.tsx'
import { ErrorState, Loading } from '../components/States.tsx'
import { formatNumber } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useMeta, useStats } from '../lib/queries.ts'
import type { Meta, Stats } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

const pages = {
  disputes: '/admin/disputes',
  ledger: '/admin/ledger',
  users: '/admin/users',
  desks: '/admin/desks',
  disposal: '/desk?view=disposal',
  audit: '/admin/audit',
}

function Numbers({ stats, meta }: { stats: Stats; meta: Meta }) {
  const words = t.admin
  const row = (title: string, count = 0, to?: string): Row => ({
    key: title,
    title,
    action: (
      <span className="flex items-center gap-3">
        <span className="text-heading font-semibold tabular-nums">{formatNumber(count)}</span>
        {/* The space is kept, so that the figures stand in one column. */}
        <span className="flex min-h-11 w-8 shrink-0 justify-end">
          {to && count > 0 && (
            <RowLink to={to} action={words.open} about={title} plain />
          )}
        </span>
      </span>
    ),
  })

  return (
    <>
      <section>
        <h2 className="mt-6 mb-2 text-heading font-semibold">{words.needs}</h2>
        <DataList
          label={words.needs}
          rows={[
            row(words.disputesWaiting, stats.disputes, pages.disputes),
            row(words.uncollected(meta.limits.collectionFlagDays), stats.uncollected, '/desk?view=pickup'),
            row(words.disposable(meta.limits.disposalAfterDays), stats.disposable, pages.disposal),
          ]}
        />
      </section>
      <section>
        <h2 className="mt-6 mb-2 text-heading font-semibold">{words.numbers}</h2>
        <DataList
          label={words.numbers}
          rows={[
            row(words.incoming, stats.found.reported, '/desk?view=incoming'),
            row(words.onShelf, stats.found.at_desk, '/desk?view=shelf'),
            row(words.claimsWaiting, stats.claims.pending, '/desk?view=claims'),
            row(words.toCollect, stats.found.ready_for_pickup, '/desk?view=pickup'),
            row(words.returned, stats.found.returned),
            row(words.accounts, stats.users, pages.users),
          ]}
        />
      </section>
    </>
  )
}

export function AdminPage() {
  useTitle(t.admin.title)
  const stats = useStats()
  const meta = useMeta()

  return (
    <>
      <PageHeader title={t.admin.title} back="/desk" width="list" />
      <div className="mx-auto w-full max-w-2xl px-4 pt-5 pb-8">
        <nav aria-label={t.admin.manage}>
          <ul className="rounded-lg bg-card px-4 shadow-card">
            {Object.entries(pages).map(([key, to]) => (
              <li key={key} className="border-t border-line first:border-0">
                <Link to={to} className="flex min-h-13 items-center justify-between gap-3 py-2 font-semibold">
                  {t.admin.pages[key as keyof typeof pages]}
                  <ChevronRight aria-hidden className="shrink-0 text-soft" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {stats.data && meta.data ? (
          <Numbers stats={stats.data} meta={meta.data} />
        ) : (stats.error ?? meta.error) ? (
          <ErrorState
            error={stats.error ?? meta.error}
            busy={stats.isFetching}
            onRetry={() => void Promise.all([stats.refetch(), meta.refetch()])}
          />
        ) : (
          <Loading />
        )}
      </div>
    </>
  )
}
