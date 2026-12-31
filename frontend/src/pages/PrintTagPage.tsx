import { Navigate, useLocation, useParams } from 'react-router-dom'
import { Button } from '../components/Button.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { QrCode } from '../components/QrCode.tsx'
import { ErrorState, Loading } from '../components/States.tsx'
import { hasTag, itemTitle } from '../lib/desk.ts'
import { formatDay } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useItem, useMeta, useUser } from '../lib/queries.ts'
import type { DeskItem, Meta } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

/** The tag itself, at its size on paper. It says only what the public page says. */
function PaperTag({ item, meta }: { item: DeskItem; meta: Meta }) {
  // The desk is sent an ID card's title, which a tag that others see must not carry.
  const title = itemTitle(item.category === 'id_card' ? { type: item.type, title: null } : item)
  return (
    <article className="paper-tag mx-auto w-[70mm] break-inside-avoid border-2 border-current p-[4mm] text-center">
      <p className="text-ref-big font-extrabold whitespace-nowrap">{item.ref}</p>
      <p className="mt-1 text-heading font-bold">{title}</p>
      <p className="mt-1 font-semibold">{meta.desks.find((desk) => desk.id === item.desk)?.name}</p>
      <p>{t.desk.tag.found(formatDay(item.date))}</p>
      <QrCode path={`/items/${item.ref}`} label={t.desk.tag.qr(item.ref)} className="mx-auto mt-1 w-[48mm]" />
    </article>
  )
}

export function PrintTagPage() {
  const { ref = '' } = useParams()
  const { search } = useLocation()
  const item = useItem(ref)
  const meta = useMeta()
  const user = useUser()
  useTitle(t.desk.tag.title(ref))

  const failed = item.error ?? meta.error
  const back = `/desk/items/${ref}${search}`
  let content = failed ? (
    <ErrorState
      error={failed}
      busy={item.isFetching || meta.isFetching}
      onRetry={() => void Promise.all([item.refetch(), meta.refetch()])}
    />
  ) : (
    <Loading />
  )
  if (item.data && meta.data && user) {
    // The desk page says why there is no tag.
    if (!hasTag(item.data, user)) return <Navigate to={back} replace />
    content = (
      <>
        {/* A sheet to see the tag on. On paper there is only the tag. */}
        <div className="rounded-lg bg-card px-4 py-8 shadow-card print:rounded-none print:bg-transparent print:p-0 print:shadow-none">
          <PaperTag item={item.data} meta={meta.data} />
        </div>
        <div className="mt-4 grid print:hidden">
          <Button onClick={() => window.print()}>{t.desk.tag.print}</Button>
        </div>
      </>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
      <div className="print:hidden">
        <PageHeader title={t.desk.tag.title(ref)} back={back} />
      </div>
      <div className="px-4 pt-4 pb-8 print:p-0">{content}</div>
    </div>
  )
}
