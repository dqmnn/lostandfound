import { Link } from 'react-router-dom'
import { AdminFrame } from '../components/AdminFrame.tsx'
import { ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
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
          <ul className="border-b border-line">
            {meta.data.desks.map((desk) => (
              <li key={desk.id} className="flex flex-wrap items-center gap-x-3 border-t border-line py-2.5">
                <div className="flex-[1_1_12rem]">
                  <h2 className="font-bold">{desk.name}</h2>
                  <p className="text-sm text-soft">
                    {meta.data.campuses.find((each) => each.key === desk.campus)?.name}, {desk.place}
                  </p>
                  <p className="text-sm text-soft">{formatHours(desk.hours)}</p>
                </div>
                <Link to={`/admin/desks/${desk.id}`} className={`${buttonClass({ variant: 'text' })} ml-auto`}>
                  {words.edit} <span className="sr-only">{desk.name}</span>
                </Link>
              </li>
            ))}
          </ul>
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
