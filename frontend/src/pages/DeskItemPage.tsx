import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { CheckInForm } from '../components/CheckInForm.tsx'
import { ClaimCompare } from '../components/ClaimCompare.tsx'
import { DataList } from '../components/DataList.tsx'
import { DeskNotice, type Notice } from '../components/DeskNotice.tsx'
import { DeskRecord } from '../components/DeskRecord.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { HandOver } from '../components/HandOver.tsx'
import { ItemActions } from '../components/ItemActions.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { TagNumber } from '../components/TagNumber.tsx'
import { ApiError } from '../lib/api.ts'
import { hasTag, isDeskView, itemTitle } from '../lib/desk.ts'
import { overtakenMessage } from '../lib/errors.ts'
import { formatDay, formatDayTime, formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useDeskClaims, useItem, useMeta, useUser } from '../lib/queries.ts'
import { forgetScan } from '../lib/scan.ts'
import type { DeskClaim, DeskItem, Meta, User } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

function statusLine(item: DeskItem): string {
  const words = t.desk.status
  if (item.status === 'reported') {
    const by = item.expiresAt
    return by && new Date(by) > new Date() ? words.reported(formatDayTime(by)) : words.overdue
  }
  return words[item.status as Exclude<keyof typeof words, 'reported' | 'overdue'>] ?? ''
}

/** The band with "Back", and under it the name of the item once there is one. */
function Head({ children }: { children?: ReactNode }) {
  const { search } = useLocation()
  return <PageHeader pane back={`/desk${search}`} under={children} />
}

/** Why the desk has nothing to do with this item, with a way on. */
function Refused({ title, hint, publicPage }: { title: string; hint: string; publicPage?: string }) {
  const { search } = useLocation()
  return (
    <>
      <Head />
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
    </>
  )
}

/** What to do after an item is listed: the tag, then the next one. */
function Listed({ item, walkIn }: { item: DeskItem; walkIn: boolean }) {
  const { search } = useLocation()
  const incoming = new URLSearchParams(search)
  incoming.set('view', 'incoming')
  const box = useRef<HTMLDivElement>(null)
  // The form that was here has gone, with the focus that was in it.
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  return (
    <div ref={box} tabIndex={-1} role="status" className="mt-3 rounded-lg bg-card p-4 shadow-card outline-none">
      <p className="text-center font-semibold">{t.desk.intake.done}</p>
      <TagNumber>{item.ref}</TagNumber>
      <div className="grid gap-2.5">
        <ButtonLink to={`/desk/items/${item.ref}/tag${search}`}>{t.desk.tag.print}</ButtonLink>
        {walkIn ? (
          <ButtonLink to={`/desk/walk-in${search}`} variant="line">
            {t.desk.intake.another}
          </ButtonLink>
        ) : (
          <ButtonLink to={`/desk?${incoming}`} variant="line">
            {t.desk.intake.next}
          </ButtonLink>
        )}
        <ButtonLink to={`/desk${search}`} variant="line">
          {t.desk.backToDesk}
        </ButtonLink>
      </div>
    </div>
  )
}

/** Claims that have ended, for the record. */
function Earlier({ claims }: { claims: DeskClaim[] }) {
  if (!claims.length) return null
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-heading font-semibold">{t.desk.claim.earlier}</h2>
      <DataList
        label={t.desk.claim.earlier}
        rows={claims.map((claim) => ({
          key: claim.id,
          reference: formatDay(claim.createdAt),
          title: claim.claimant?.name ?? t.desk.claim.unnamed,
          detail:
            claim.rejectCode === 'returned_to_other'
              ? t.desk.claim.returnedToOther
              : [t.desk.claim.status[claim.status], claim.rejectReason].filter(Boolean).join(': '),
        }))}
      />
    </section>
  )
}

interface ForDeskProps {
  item: DeskItem
  /** The item is being asked for again, so what it says may be old. */
  fetching: boolean
  meta: Meta
  user: User
}

function ForDesk({ item, fetching, meta, user }: ForDeskProps) {
  const title = itemTitle(item)
  const state = useLocation().state as { done?: string; desk?: string } | null
  const done = state?.done
  const { search } = useLocation()
  const [notice, setNotice] = useState<Notice | null>(null)
  const deskView = item.type === 'found' && isDeskView(item) && (user.role === 'admin' || item.desk === user.desk)
  // Nothing can have been claimed before it was listed.
  const claims = useDeskClaims(item.ref, deskView && item.listedAt != null)
  const publicPage = `/items/${item.ref}`
  // A scanned code is of no use for an item that is not waiting to be collected.
  useEffect(() => {
    if (!fetching && item.status !== 'ready_for_pickup') forgetScan()
  })

  if (item.type === 'lost') {
    return <Refused title={t.desk.isLost(item.ref)} hint={t.desk.isLostHint} publicPage={publicPage} />
  }
  // Its old desk can no longer see it, so this comes before what it may see.
  if (done === 'moved') return <Refused title={t.desk.move.done(item.ref, state?.desk ?? '')} hint="" />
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

  const listedNow = done === 'checkedIn' || done === 'walkIn'
  const checkingIn = !done && item.status === 'reported' && new Date(item.expiresAt ?? 0) > new Date()
  const pending = claims.data?.filter((claim) => claim.status === 'pending') ?? []
  const current = claims.data?.find((claim) => claim.status === 'approved')
  const paid = item.status === 'ready_for_pickup' ? claims.data?.find((claim) => claim.status === 'paid') : undefined
  const earlier = claims.data?.filter((claim) => !['pending', 'approved', 'paid'].includes(claim.status)) ?? []
  const overtakenBy = (error: unknown) => setNotice({ text: overtakenMessage(error), problem: true })
  const report = (text: string) => setNotice({ text })
  const compare = pending.length > 0 && (
    <ClaimCompare
      claims={pending}
      item={item}
      meta={meta}
      onDone={report}
      onOvertaken={overtakenBy}
    />
  )

  return (
    <>
      <Head>
        <h1 className="pb-2">
          <span className="block text-name font-bold tracking-tight">{title}</span>
          <span className="mt-1 block text-button font-semibold">{item.ref}</span>
        </h1>
      </Head>
      <div className="px-4 pt-1">
        <DeskNotice notice={notice} />
        {listedNow ? (
          <Listed item={item} walkIn={done === 'walkIn'} />
        ) : (
          // What was just done says it already.
          <p className={notice && item.status === 'returned' ? 'hidden' : 'mt-3'}>
            {current?.expiresAt
              ? t.desk.claim.approvedFor(
                  current.claimant?.name ?? t.desk.claim.unnamed,
                  formatKes(current.payment?.amount ?? 0),
                  formatDayTime(current.expiresAt),
                )
              : statusLine(item)}
          </p>
        )}
        {item.status === 'returned' && (
          <div className="mt-3">
            <ButtonLink to={`/desk${search}`}>{t.desk.backToDesk}</ButtonLink>
          </div>
        )}
        {claims.error && !claims.data && (
          <ErrorState error={claims.error} busy={claims.isFetching} onRetry={() => void claims.refetch()} />
        )}
        {claims.isLoading && <Loading />}
      </div>
      {paid && (
        <HandOver item={item} claim={paid} meta={meta} user={user} onDone={report} onOvertaken={overtakenBy} />
      )}
      {item.status === 'at_desk' && compare}
      <div className={checkingIn ? 'px-4' : 'px-4 pb-8'}>
        {!(item.status === 'at_desk' && pending.length > 0) && <DeskRecord item={item} title={title} />}
        {hasTag(item, user) && !listedNow && (
          <div className="mt-4 grid">
            <ButtonLink to={`/desk/items/${item.ref}/tag${search}`} variant="line">
              {t.desk.tag.print}
            </ButtonLink>
          </div>
        )}
        {item.status === 'at_desk' && !listedNow && (
          <ItemActions item={item} meta={meta} user={user} onDone={report} onOvertaken={overtakenBy} />
        )}
        <Earlier claims={earlier} />
      </div>
      {item.status !== 'at_desk' && compare}
      {checkingIn && <CheckInForm refNo={item.ref} meta={meta} onUnsure={(text) => setNotice({ text, problem: true })} />}
    </>
  )
}

export function DeskItemPage() {
  const { ref = '' } = useParams()
  const item = useItem(ref)
  const meta = useMeta()
  const user = useUser()
  const gone = item.error instanceof ApiError && item.error.code === 'NOT_FOUND'
  useTitle(item.data ? t.item.tabTitle(item.data.ref, itemTitle(item.data)) : ref)

  const failed = item.error ?? meta.error
  return (
    // One column, so that "Back" lines up with the page on a wide screen.
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
      {gone ? (
        <Refused title={t.desk.notHere(ref)} hint={t.desk.notHereHint} />
      ) : item.data && meta.data && user ? (
        <ForDesk key={ref} item={item.data} fetching={item.isFetching} meta={meta.data} user={user} />
      ) : (
        <>
          <Head />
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
    </div>
  )
}
