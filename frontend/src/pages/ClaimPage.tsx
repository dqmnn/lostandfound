import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { ConfirmAction } from '../components/ConfirmAction.tsx'
import { DataList } from '../components/DataList.tsx'
import { MetaGate } from '../components/MetaGate.tsx'
import { PaySection } from '../components/PaySection.tsx'
import { PickupSection } from '../components/PickupSection.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { api } from '../lib/api.ts'
import { claimSentence, deskName } from '../lib/claimView.ts'
import { formatHours } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useMyClaims } from '../lib/queries.ts'
import type { Claim, Meta } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

interface ViewProps {
  claim: Claim
  meta: Meta
  reload: () => Promise<boolean>
}

function ClaimView({ claim, meta, reload }: ViewProps) {
  const title = claim.item.title ?? t.item.idCardTitle('found')
  const desk = meta.desks.find((each) => each.id === claim.item.desk)
  const open = claim.status === 'pending' || claim.status === 'approved'
  const waiting = claim.waiverRequest && claim.status === 'pending'

  const withdraw = (
    <ConfirmAction
      action={t.claim.withdraw.action}
      title={t.claim.withdraw.title}
      keep={t.claim.withdraw.keep}
      perform={() => api(`/claims/${claim.id}/withdraw`, { method: 'POST' })}
    >
      <p>{t.claim.withdraw.text}</p>
    </ConfirmAction>
  )
  // The slip with the code says where to go by itself.
  const slip = claim.status === 'paid' && claim.payment?.status !== 'disputed'
  // Read out when an action or an answer from the desk changes where the claim stands.
  const sentence = claimSentence(claim, meta)
  const [first] = useState(sentence)

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <div className="px-4 pb-4">
        <p role="status" className="sr-only">
          {sentence === first ? '' : sentence}
        </p>
        {!slip && <p className="text-button font-semibold">{sentence}</p>}
        {waiting && <p className="mt-2 text-soft">{t.claim.waiverAsked}</p>}
        {claim.waiver && <p className="mt-2 text-soft">{t.claim.waived}</p>}
        {claim.status === 'refunded' && claim.dispute?.note && <p className="mt-2">{t.pickup.adminSaid(claim.dispute.note)}</p>}
        {claim.status === 'paid' && <PickupSection claim={claim} meta={meta} desk={deskName(claim, meta)} />}
        <div className="mt-4">
          <DataList
            heading="h2"
            rows={[
              {
                key: claim.item.ref,
                reference: claim.item.ref,
                title,
                detail: desk && (
                  <>
                    {deskName(claim, meta)}, {desk.place}
                    <br />
                    {formatHours(desk.hours)}
                  </>
                ),
              },
            ]}
          />
        </div>
        <p className="mt-3">
          <Link to={`/items/${claim.lostRef}`} className={buttonClass({ variant: 'text' })}>
            {t.claim.seeReport(claim.lostRef)}
          </Link>
        </p>
      </div>
      {claim.status === 'approved' ? (
        <PaySection claim={claim} meta={meta} reload={reload}>
          {withdraw}
        </PaySection>
      ) : (
        open && <div className="px-4 pb-8">{withdraw}</div>
      )}
    </div>
  )
}

export function ClaimPage() {
  const { id = '' } = useParams()
  const claims = useMyClaims()
  const claim = claims.data?.find((each) => each.id === id)
  const heading = claim?.status === 'paid' ? t.pickup.title : t.claim.yours
  const reload = async () => !(await claims.refetch()).isError
  useTitle(heading)

  return (
    <MetaGate title={heading} back="/mine">
      {(meta) =>
        claim ? (
          <ClaimView claim={claim} meta={meta} reload={reload} />
        ) : claims.data ? (
          <EmptyState title={t.claim.gone} hint={t.claim.goneHint} action={<ButtonLink to="/mine">{t.claim.seeMine}</ButtonLink>} />
        ) : claims.error ? (
          <ErrorState error={claims.error} busy={claims.isFetching} onRetry={() => void claims.refetch()} />
        ) : (
          <Loading />
        )
      }
    </MetaGate>
  )
}
