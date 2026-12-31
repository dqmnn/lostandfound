import { useLocation, useParams } from 'react-router-dom'
import { ActionBar } from '../components/ActionBar.tsx'
import { BackButton } from '../components/BackButton.tsx'
import { ButtonLink } from '../components/Button.tsx'
import { Card, Facts } from '../components/Card.tsx'
import { CostSection } from '../components/CostSection.tsx'
import { ItemPhoto } from '../components/ItemPhoto.tsx'
import { OwnerActions } from '../components/OwnerActions.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { ShareButton } from '../components/ShareButton.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { Timeline } from '../components/Timeline.tsx'
import { WakingNotice } from '../components/WakingNotice.tsx'
import { ApiError } from '../lib/api.ts'
import { claimOn, claimSentence } from '../lib/claimView.ts'
import { t } from '../lib/i18n/index.ts'
import { itemFacts, itemSteps, nextSentence, standing } from '../lib/itemView.ts'
import { usePhoto } from '../lib/photo.ts'
import { useItem, useMeta, useMyClaims } from '../lib/queries.ts'
import type { Item, Meta } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

const listed = { found: 'at_desk', lost: 'searching' } as const

/** The photo above everything on a phone, to the edges; beside it on a wide screen. */
const frame =
  'flex flex-1 flex-col wide:grid wide:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] wide:content-start wide:gap-x-8 wide:px-4 wide:py-6'
const photoFrame =
  'relative mx-auto w-full max-w-xl overflow-hidden mid:rounded-lg mid:shadow-card mid:max-wide:mt-4 wide:max-w-none wide:self-start'

function ItemView({ item, meta }: { item: Item; meta: Meta }) {
  const title = item.title ?? t.item.idCardTitle(item.type)
  const isListed = item.status === listed[item.type]
  // A photo is public only while its item is listed.
  const photo = usePhoto(item.category === 'id_card' ? null : item.photo, !isListed)
  const steps = itemSteps(item)
  const saved = (useLocation().state as { saved?: boolean } | null)?.saved === true
  const claims = useMyClaims()
  const claim = claimOn(claims.data, item.ref)
  // A finder cannot claim what they reported, nor an owner find their own. Someone signed in
  // is offered nothing until it is known whether they have claimed it already.
  const action = !isListed || item.view === 'owner' || claim || claims.isLoading ? null : item.type

  const secrets = item.view === 'owner' && item.type === 'lost' && item.details

  return (
    <div className={frame}>
      <div className={photoFrame}>
        <ItemPhoto src={photo} category={item.category} alt={t.item.photoOf(title)} />
        <div className="absolute inset-x-4 top-3 flex items-start gap-2">
          <BackButton to="/" floating />
          <div className="ml-auto flex items-start gap-2">
            <ShareButton title={title} />
          </div>
        </div>
      </div>
      {/* On a phone the box disappears, so the action bar can stay at the bottom of the whole page. */}
      <div className="contents wide:block">
        <div className="mx-auto grid w-full max-w-xl gap-3 px-4 pt-5 pb-6 mid:px-0 wide:p-0">
          {saved && (
            <p role="status" className="font-semibold text-accent">
              {t.report.saved}
            </p>
          )}
          <div className="mb-1">
            <h1 className="text-name font-bold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-soft">{standing(item, meta)}</p>
          </div>
          {claim && (
            <Card title={t.claim.yours}>
              <p>{claimSentence(claim, meta)}</p>
            </Card>
          )}
          <Card title={t.item.details}>
            <Facts facts={itemFacts(item, meta)} />
          </Card>
          {item.description && (
            <Card title={t.item.description}>
              <p className="whitespace-pre-line">{item.description}</p>
            </Card>
          )}
          {isListed && !claim && <CostSection item={item} meta={meta} />}
          {secrets && (
            <Card title={t.owner.private}>
              <p className="mb-4 text-note text-soft">{t.report.privateHint}</p>
              <Facts
                stacked
                facts={[
                  { term: t.report.marks, value: secrets.marks },
                  { term: t.report.contents, value: secrets.contents },
                  { term: t.report.lastSpot, value: secrets.lastSpot },
                ].filter(({ value }) => value)}
              />
            </Card>
          )}
          <Card title={t.item.next}>
            <p>{nextSentence(item, meta)}</p>
            {steps.length > 0 && (
              <div className="mt-4" aria-label={t.item.progress} role="group">
                <Timeline steps={steps} />
              </div>
            )}
          </Card>
        </div>
        {item.view === 'owner' && <OwnerActions item={item} />}
        {claim && (
          <ActionBar>
            <ButtonLink to={`/claims/${claim.id}`}>{t.claim.see}</ButtonLink>
          </ActionBar>
        )}
        {action && (
          <ActionBar>
            {action === 'found' ? (
              <ButtonLink to={`/items/${item.ref}/claim`}>{t.item.claim}</ButtonLink>
            ) : (
              <ButtonLink to={`/report/found?lost=${item.ref}`}>{t.item.foundIt}</ButtonLink>
            )}
          </ActionBar>
        )}
      </div>
    </div>
  )
}

const placeholder = (
  <div className={frame}>
    <div className={`${photoFrame} aspect-4/3 bg-wash`} />
    <div className="mx-auto grid w-full max-w-xl gap-3 px-4 pt-5 mid:px-0 wide:p-0">
      <div className="h-7 w-3/4 rounded-sm bg-wash" />
      <div className="h-6 w-1/3 rounded-sm bg-wash" />
      <div className="h-44 rounded-lg bg-card shadow-card" />
      <div className="h-32 rounded-lg bg-card shadow-card" />
    </div>
  </div>
)

export function ItemPage() {
  const { ref = '' } = useParams()
  const item = useItem(ref)
  const meta = useMeta()
  const gone = item.error instanceof ApiError && item.error.code === 'NOT_FOUND'
  // A claimed item leaves the list while it is held, but its claim can still be opened.
  const claim = claimOn(useMyClaims().data, ref)
  useTitle(item.data ? t.item.tabTitle(item.data.ref, item.data.title ?? t.item.idCardTitle(item.data.type)) : gone ? t.item.gone : ref)

  if (item.data && meta.data) return <ItemView item={item.data} meta={meta.data} />

  const failed = item.error ?? meta.error
  return (
    <>
      {(gone || failed) && <PageHeader back="/" />}
      {gone ? (
        <EmptyState
          as="h1"
          title={t.item.gone}
          hint={claim ? t.claim.stillYours : t.item.goneHint}
          action={
            claim ? (
              <ButtonLink to={`/claims/${claim.id}`}>{t.claim.see}</ButtonLink>
            ) : (
              <ButtonLink to="/">{t.item.browseInstead}</ButtonLink>
            )
          }
        />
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
            <>
              <WakingNotice />
              <Loading>{placeholder}</Loading>
            </>
          )}
        </>
      )}
    </>
  )
}
