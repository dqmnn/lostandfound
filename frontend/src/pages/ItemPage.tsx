import { useLocation, useParams } from 'react-router-dom'
import { ActionBar } from '../components/ActionBar.tsx'
import { ButtonLink } from '../components/Button.tsx'
import { CostSection } from '../components/CostSection.tsx'
import { OwnerActions } from '../components/OwnerActions.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { ShareButton } from '../components/ShareButton.tsx'
import { Stamp } from '../components/Stamp.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { TagLarge } from '../components/Tag.tsx'
import { TagPicture } from '../components/TagPicture.tsx'
import { Timeline } from '../components/Timeline.tsx'
import { ApiError } from '../lib/api.ts'
import { claimOn, claimSentence } from '../lib/claimView.ts'
import { t } from '../lib/i18n/index.ts'
import { itemFacts, itemSteps, nextSentence } from '../lib/itemView.ts'
import { usePhoto } from '../lib/photo.ts'
import { useItem, useMeta, useMyClaims } from '../lib/queries.ts'
import type { Item, Meta } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

const listed = { found: 'at_desk', lost: 'searching' } as const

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

  return (
    <>
      <PageHeader back="/" end={<ShareButton title={title} />} />
      {saved && (
        <p role="status" className="mx-auto mb-7 w-full max-w-md px-4 font-semibold text-stamp">
          {t.report.saved}
        </p>
      )}
      <div className="flex flex-1 flex-col wide:grid wide:grid-cols-[minmax(0,26rem)_minmax(0,28rem)] wide:content-start wide:justify-center wide:gap-x-10 wide:pb-10">
        <div className="mx-auto -mt-3.5 w-full max-w-md px-4 pt-6 wide:mt-0 wide:max-w-none">
          <TagLarge
            reference={item.ref}
            title={title}
            facts={itemFacts(item, meta)}
            stamp={<Stamp>{t.stamps[item.status]}</Stamp>}
            picture={<TagPicture src={photo} idCard={item.category === 'id_card'} alt={t.item.photoOf(title)} />}
          />
        </div>
        {/* On a phone the box disappears, so the action bar can stay at the bottom of the whole page. */}
        <div className="contents wide:block">
          <div className="mx-auto w-full max-w-md px-4 pb-5 wide:max-w-none wide:px-0 wide:pt-2 wide:[&>section:first-child>h2]:mt-0">
            {claim && (
              <section>
                <h2 className="mt-6 mb-2 text-heading font-bold">{t.claim.yours}</h2>
                <p>{claimSentence(claim, meta)}</p>
              </section>
            )}
            {isListed && !claim && <CostSection item={item} meta={meta} />}
            {item.description && (
              <section>
                <h2 className="mt-6 mb-2 text-heading font-bold">{t.item.description}</h2>
                <p className="whitespace-pre-line">{item.description}</p>
              </section>
            )}
            {item.view === 'owner' && item.details && item.type === 'lost' && (
              <section>
                <h2 className="mt-6 mb-2 text-heading font-bold">{t.owner.private}</h2>
                <p className="mb-2 text-note text-soft">{t.report.privateHint}</p>
                <dl>
                  {(
                    [
                      [t.report.marks, item.details.marks],
                      [t.report.contents, item.details.contents],
                      [t.report.lastSpot, item.details.lastSpot],
                    ] as const
                  ).map(
                    ([term, value]) =>
                      value && (
                        <div key={term} className="border-t border-line py-2">
                          <dt className="text-sm text-soft">{term}</dt>
                          <dd className="whitespace-pre-line">{value}</dd>
                        </div>
                      ),
                  )}
                </dl>
              </section>
            )}
            <section>
              <h2 className="mt-6 mb-2 text-heading font-bold">{t.item.next}</h2>
              <p>{nextSentence(item, meta)}</p>
              {steps.length > 0 && (
                <div className="mt-4" aria-label={t.item.progress} role="group">
                  <Timeline steps={steps} />
                </div>
              )}
            </section>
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
    </>
  )
}

const placeholder = (
  <div className="mx-auto max-w-md px-4 pt-6">
    <div className="tag tag-big">
      <div className="aspect-[1/0.86] bg-line" />
      <div className="mt-4 h-11 w-1/2 bg-manila-edge/50" />
      <div className="mt-3 h-28 bg-manila-edge/30" />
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
      <PageHeader back="/" />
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
            <Loading>{placeholder}</Loading>
          )}
        </>
      )}
    </>
  )
}
