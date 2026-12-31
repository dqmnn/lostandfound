import { Link } from 'react-router-dom'
import { AdminFrame } from '../components/AdminFrame.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { DataList } from '../components/DataList.tsx'
import { PagedList } from '../components/PagedList.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { formatDay, formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useMeta, usePaged, useStats } from '../lib/queries.ts'
import type { LedgerRow, Stats } from '../lib/types.ts'

const words = t.admin.ledger

/** The API's own sums, which cover every payment and not only those shown. */
function Totals({ money }: { money: Stats['money'] }) {
  const totals = [
    [words.held, money.escrowed],
    [words.released, money.released],
    [words.disputed, money.disputed],
    [words.refunded, money.refunded],
  ] as const

  return (
    <section>
      <h2 className="mb-2 text-heading font-bold">{words.totals}</h2>
      <dl className="border-b border-line">
        {totals.map(([term, sum]) => (
          <div key={term} className="border-t border-line py-2">
            <div className="flex flex-wrap justify-between gap-x-3">
              <dt>{term}</dt>
              <dd className="font-bold">{formatKes(sum?.amount ?? 0)}</dd>
            </div>
            {term === words.released && sum && (
              <dd className="text-sm text-soft">
                {words.shares(formatKes(sum.finderShare), formatKes(sum.deskShare))}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  )
}

export function LedgerPage() {
  const stats = useStats()
  const meta = useMeta()
  const query = usePaged<LedgerRow>('/admin/ledger')

  return (
    <AdminFrame title={t.admin.pages.ledger}>
      {meta.data?.demo && <p className="mb-3 text-soft">{t.item.demoMoney}</p>}
      {stats.data ? (
        <Totals money={stats.data.money} />
      ) : stats.error ? (
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <Loading />
      )}
      <div className="mt-6">
        <PagedList query={query}>
          {(rows) =>
            rows.length ? (
              <DataList
                label={t.admin.pages.ledger}
                rows={rows.map((row) => ({
                  key: row.id,
                  reference: row.ref,
                  title: `${formatKes(row.amount)}, ${words.status[row.status]}`,
                  detail: [
                    words.split(formatKes(row.finderShare), formatKes(row.deskShare)),
                    row.payer && words.payer(row.payer.name),
                    row.finder && words.finder(row.finder.name),
                    [formatDay(row.createdAt), meta.data?.desks.find((each) => each.id === row.desk)?.name]
                      .filter(Boolean)
                      .join(', '),
                  ]
                    .filter(Boolean)
                    .map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    )),
                  action: (
                    <Link to={`/desk/items/${row.ref}`} className={buttonClass({ variant: 'text' })}>
                      {t.admin.open} <span className="sr-only">{row.ref}</span>
                    </Link>
                  ),
                }))}
              />
            ) : (
              <EmptyState title={words.empty} hint={words.emptyHint} />
            )
          }
        </PagedList>
      </div>
    </AdminFrame>
  )
}
