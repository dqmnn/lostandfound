import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { CheckInForm } from '../components/CheckInForm.tsx'
import { DeskRecord } from '../components/DeskRecord.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { TagNumber } from '../components/TagNumber.tsx'
import { ApiError } from '../lib/api.ts'
import { isDeskView, itemTitle } from '../lib/desk.ts'
import { formatDayTime } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useItem, useMeta, useUser } from '../lib/queries.ts'
import type { DeskItem, Meta, User } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

function statusLine(item: DeskItem): string {
  const words = t.desk.status
  if (item.status === 'reported') {
    const by = item.expiresAt
    return by && new Date(by) > new Date() ? words.reported(formatDayTime(by)) : words.overdue
  }
  return words[item.status as Exclude<keyof typeof words, 'reported' | 'overdue'>] ?? ''
}

/** Why the desk has nothing to do with this item, with a way on. */
function Refused({ title, hint, publicPage }: { title: string; hint: string; publicPage?: string }) {
  const { search } = useLocation()
  return (
    <EmptyState
      as="h1"
      title={title}
      hint={hint}
      action={
        <div className="grid gap-2.5">
          <ButtonLink to={`/desk${search}`}>{t.desk.backToDesk}</ButtonLink>
          {publicPage && (
            <Link to={publicPage} className={buttonClass({ variant: 'text' })}>
              {t.desk.seeItem}
            </Link>
          )}
        </div>
      }
    />
  )
}

/** What to do after an item is listed: the tag, then the next one. */
function Listed({ item, walkIn }: { item: DeskItem; walkIn: boolean }) {
  const { search } = useLocation()
  return (
    <div role="status" className="mt-3">
      <p className="font-semibold">{t.desk.intake.done}</p>
      <TagNumber>{item.ref}</TagNumber>
      <div className="grid gap-2.5">
        {walkIn ? (
          <ButtonLink to={`/desk/walk-in${search}`}>{t.desk.intake.another}</ButtonLink>
        ) : (
          <ButtonLink to="/desk?view=incoming">{t.desk.intake.next}</ButtonLink>
        )}
        <ButtonLink to={`/desk${search}`} variant="line">
          {t.desk.backToDesk}
        </ButtonLink>
      </div>
    </div>
  )
}

function ForDesk({ item, meta, user }: { item: DeskItem; meta: Meta; user: User }) {
  const title = itemTitle(item)
  const done = (useLocation().state as { done?: string } | null)?.done
  const [unsure, setUnsure] = useState<string | null>(null)
  const publicPage = `/items/${item.ref}`

  if (item.type === 'lost') {
    return <Refused title={t.desk.isLost(item.ref)} hint={t.desk.isLostHint} publicPage={publicPage} />
  }
  if (user.role === 'staff' && item.desk !== user.desk) {
    const desk = meta.desks.find((each) => each.id === item.desk)?.name ?? t.claim.theDesk
    return <Refused title={t.desk.otherDesk(item.ref, desk)} hint={t.desk.otherDeskHint} publicPage={publicPage} />
  }
  if (!isDeskView(item)) {
    return (
      <Refused
        title={item.view === 'owner' ? t.desk.conflict.found : t.desk.conflict.claimed}
        hint={t.desk.conflict.hint}
      />
    )
  }

  const checkingIn = item.status === 'reported' && new Date(item.expiresAt ?? 0) > new Date()

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
      <div className="px-4">
        <h1>
          <span className="block text-title font-bold condensed-ref">{item.ref}</span>
          <span className="block text-heading font-bold">{title}</span>
        </h1>
        {unsure && (
          <p role="alert" className="mt-3 font-semibold text-red">
            {unsure}
          </p>
        )}
        {done === 'checkedIn' || done === 'walkIn' ? (
          <Listed item={item} walkIn={done === 'walkIn'} />
        ) : (
          <p className="mt-2">{statusLine(item)}</p>
        )}
        <div className={checkingIn && !done ? undefined : 'pb-8'}>
          <DeskRecord item={item} title={title} />
        </div>
      </div>
      {checkingIn && !done && <CheckInForm refNo={item.ref} meta={meta} onUnsure={setUnsure} />}
    </div>
  )
}

export function DeskItemPage() {
  const { ref = '' } = useParams()
  const { search } = useLocation()
  const item = useItem(ref)
  const meta = useMeta()
  const user = useUser()
  const gone = item.error instanceof ApiError && item.error.code === 'NOT_FOUND'
  useTitle(item.data ? t.item.tabTitle(item.data.ref, itemTitle(item.data)) : ref)

  const failed = item.error ?? meta.error
  return (
    <>
      <PageHeader back={`/desk${search}`} />
      {gone ? (
        <Refused title={t.desk.notHere(ref)} hint={t.desk.notHereHint} />
      ) : item.data && meta.data && user ? (
        <ForDesk key={ref} item={item.data} meta={meta.data} user={user} />
      ) : (
        <>
          <h1 className="sr-only">{ref}</h1>
          {failed ? (
            <ErrorState
              error={failed}
              busy={item.isFetching || meta.isFetching}
              onRetry={() => void Promise.all([item.refetch(), meta.refetch()])}
            />
          ) : (
            <Loading />
          )}
        </>
      )}
    </>
  )
}
