import { AdminFrame } from '../components/AdminFrame.tsx'
import { Card } from '../components/Card.tsx'
import { DataList } from '../components/DataList.tsx'
import { PagedList } from '../components/PagedList.tsx'
import { RowLink } from '../components/RowLink.tsx'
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
    <Card title={words.totals}>
      <dl className="-my-2.5">
        {totals.map(([term, sum]) => (
          <div key={term} className="flex flex-wrap justify-between gap-x-3 border-t border-line py-2.5 first:border-0">
            <dt>{term}</dt>
            <dd className="font-semibold">{formatKes(sum?.amount ?? 0)}</dd>
            {term === words.released && sum && (
              <dd className="w-full text-sm text-soft">
                {words.shares(formatKes(sum.finderShare), formatKes(sum.deskShare))}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </Card>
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
      <div className="mt-4">
        <PagedList query={query}>
          {(rows) =>
            rows.length ? (
              <DataList
                label={t.admin.pages.ledger}
                heading="h2"
                rows={rows.map((row) => ({
                  key: row.id,
                  title: `${row.ref}, ${formatKes(row.amount)}`,
                  detail: [
                    [words.status[row.status], formatDay(row.createdAt)].join(', '),
                    words.split(formatKes(row.finderShare), formatKes(row.deskShare)),
                    [row.payer && words.payer(row.payer.name), row.finder && words.finder(row.finder.name)]
                      .filter(Boolean)
                      .join(', '),
                    meta.data?.desks.find((each) => each.id === row.desk)?.name,
                  ]
                    .filter(Boolean)
                    .map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    )),
                  action: <RowLink to={`/desk/items/${row.ref}`} action={t.admin.open} about={row.ref} plain />,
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
