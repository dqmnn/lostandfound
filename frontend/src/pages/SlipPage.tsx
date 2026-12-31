import { Navigate, useParams } from 'react-router-dom'
import { ButtonLink } from '../components/Button.tsx'
import { Card, Facts } from '../components/Card.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { ErrorState, Loading } from '../components/States.tsx'
import { formatDayTime, formatHours } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useItem, useMeta } from '../lib/queries.ts'
import { useTitle } from '../lib/useTitle.ts'

/** What a finder takes to the desk. */
export function SlipPage() {
  useTitle(t.slip.title)
  const { ref = '' } = useParams()
  const item = useItem(ref)
  const meta = useMeta()
  const header = <PageHeader title={t.slip.title} back="/mine" width="form" />

  if (!item.data || !meta.data) {
    const error = item.error ?? meta.error
    return (
      <>
        {header}
        {error ? (
          <ErrorState error={error} onRetry={() => void Promise.all([item.refetch(), meta.refetch()])} />
        ) : (
          <Loading />
        )}
      </>
    )
  }
  // Only a finder whose item is still to be handed in has a slip.
  const { view, status, expiresAt } = item.data
  const desk = meta.data.desks.find((each) => each.id === item.data.desk)
  if (view !== 'owner' || status !== 'reported' || !desk) return <Navigate to={`/items/${ref}`} replace />

  return (
    <>
      {header}
      <div className="mx-auto grid w-full max-w-md gap-4 px-4 pt-5 pb-8">
        <Card>
          <div className="py-2 text-center">
            <p>{t.slip.give}</p>
            <p className="mt-2 text-code font-extrabold whitespace-nowrap">{ref}</p>
          </div>
        </Card>
        <Card title={t.slip.limitTitle(meta.data.limits.reportExpiryHours)}>
          <Facts
            facts={[
              { term: t.slip.desk, value: desk.name },
              { term: t.slip.place, value: desk.place },
              { term: t.slip.hours, value: formatHours(desk.hours) },
              { term: t.slip.deadline, value: expiresAt ? formatDayTime(expiresAt) : '' },
            ].filter(({ value }) => value)}
          />
        </Card>
        <div>
          <p>{expiresAt && t.slip.limit(formatDayTime(expiresAt))}</p>
          <p className="mt-2 text-soft">{t.slip.then}</p>
        </div>
        <div className="grid gap-2.5 print:hidden">
          <ButtonLink to="/mine">{t.slip.mine}</ButtonLink>
          <ButtonLink to="/report/found" variant="line">
            {t.slip.another}
          </ButtonLink>
        </div>
      </div>
    </>
  )
}
