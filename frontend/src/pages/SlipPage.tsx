import { Navigate, useParams } from 'react-router-dom'
import { ButtonLink } from '../components/Button.tsx'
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
  const header = <PageHeader title={t.slip.title} back="/mine" />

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
      <div className="mx-auto w-full max-w-md pb-8">
        <div className="bg-stamp px-4 pt-5 pb-6 text-center text-page wide:rounded-md">
          <p>{t.slip.give}</p>
          <p className="my-2 text-code font-extrabold whitespace-nowrap condensed-ref">{ref}</p>
          <p className="text-heading font-bold">{desk.name}</p>
          <p>{desk.place}</p>
          <p className="mt-1">{formatHours(desk.hours)}</p>
        </div>
        <div className="px-4">
          <h2 className="mt-6 mb-2 text-heading font-bold">{t.slip.limitTitle(meta.data.limits.reportExpiryHours)}</h2>
          <p>{expiresAt && t.slip.limit(formatDayTime(expiresAt))}</p>
          <p className="mt-2 text-soft">{t.slip.then}</p>
          <div className="mt-5 grid gap-2.5">
            <ButtonLink to="/mine">{t.slip.mine}</ButtonLink>
            <ButtonLink to="/report/found" variant="line">
              {t.slip.another}
            </ButtonLink>
          </div>
        </div>
      </div>
    </>
  )
}
