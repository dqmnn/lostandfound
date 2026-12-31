import { Link } from 'react-router-dom'
import { buttonClass } from '../components/buttonClass.ts'
import { DataList, type Row } from '../components/DataList.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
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
    reference: formatNumber(count),
    title,
    action: to && count > 0 && (
      <Link to={to} className={buttonClass({ variant: 'text' })}>
        {words.open} <span className="sr-only">{title}</span>
      </Link>
    ),
  })

  return (
    <>
      <section>
        <h2 className="mt-4 mb-2 text-heading font-bold">{words.needs}</h2>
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
        <h2 className="mt-6 mb-2 text-heading font-bold">{words.numbers}</h2>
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
      <PageHeader title={t.admin.title} back="/desk" />
      <div className="mx-auto w-full max-w-2xl px-4 pb-8">
        <nav aria-label={t.admin.manage}>
          <ul className="grid grid-cols-2 gap-2.5 mid:grid-cols-3">
            {Object.entries(pages).map(([key, to]) => (
              <li key={key}>
                <Link to={to} className={buttonClass({ variant: 'line' })}>
                  {t.admin.pages[key as keyof typeof pages]}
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
