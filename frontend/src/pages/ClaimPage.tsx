import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { Card } from '../components/Card.tsx'
import { ConfirmAction } from '../components/ConfirmAction.tsx'
import { MetaGate } from '../components/MetaGate.tsx'
import { PaySection } from '../components/PaySection.tsx'
import { PickupSection } from '../components/PickupSection.tsx'
import { RowPhoto } from '../components/RowPhoto.tsx'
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

  // Where to go, while there is still a reason to. A paid claim has it with its code.
  const where = open && desk && (
    <Card title={desk.name}>
      <p>{desk.place}</p>
      <p className="text-soft">{formatHours(desk.hours)}</p>
    </Card>
  )
  const report = (
    <p>
      <Link to={`/items/${claim.lostRef}`} className={buttonClass({ variant: 'text' })}>
        {t.claim.seeReport(claim.lostRef)}
      </Link>
    </p>
  )

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <div className="grid gap-4 px-4 pt-5">
        <div className="flex items-center gap-3">
          <span className="shrink-0">
            <RowPhoto item={claim.item} />
          </span>
          <div>
            <h2 className="text-heading font-semibold">{title}</h2>
            <p className="mt-0.5 text-sm text-soft">{claim.item.ref}</p>
          </div>
        </div>
        <p role="status" className="sr-only">
          {sentence === first ? '' : sentence}
        </p>
        {!slip && <p className="text-button font-semibold">{sentence}</p>}
        {waiting && <p className="text-soft">{t.claim.waiverAsked}</p>}
        {claim.waiver && <p className="text-soft">{t.claim.waived}</p>}
        {claim.status === 'refunded' && claim.dispute?.note && <p>{t.pickup.adminSaid(claim.dispute.note)}</p>}
        {claim.status === 'paid' && <PickupSection claim={claim} meta={meta} desk={deskName(claim, meta)} />}
      </div>
      {claim.status === 'approved' ? (
        <PaySection claim={claim} meta={meta} reload={reload}>
          {where}
          {report}
          {withdraw}
        </PaySection>
      ) : (
        <div className="grid gap-4 px-4 pt-4 pb-8">
          {where}
          {report}
          {open && withdraw}
        </div>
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
