import { Link } from 'react-router-dom'
import { AdminFrame } from '../components/AdminFrame.tsx'
import { ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { DataList } from '../components/DataList.tsx'
import { ErrorState, Loading } from '../components/States.tsx'
import { formatHours } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useMeta } from '../lib/queries.ts'

export function DesksPage() {
  const meta = useMeta()
  const words = t.admin.desks

  return (
    <AdminFrame title={t.admin.pages.desks}>
      {meta.data ? (
        <>
          <DataList
            heading="h2"
            rows={meta.data.desks.map((desk) => ({
              key: desk.id,
              title: desk.name,
              detail: (
                <>
                  <p>
                    {meta.data.campuses.find((each) => each.key === desk.campus)?.name}, {desk.place}
                  </p>
                  <p>{formatHours(desk.hours)}</p>
                </>
              ),
              action: (
                <Link to={`/admin/desks/${desk.id}`} className={buttonClass({ variant: 'text' })}>
                  {words.edit} <span className="sr-only">{desk.name}</span>
                </Link>
              ),
            }))}
          />
          <div className="mt-5">
            <ButtonLink to="/admin/desks/new">{words.add}</ButtonLink>
          </div>
        </>
      ) : meta.isError ? (
        <ErrorState error={meta.error} busy={meta.isFetching} onRetry={() => void meta.refetch()} />
      ) : (
        <Loading />
      )}
    </AdminFrame>
  )
}
