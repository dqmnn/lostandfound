import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api.ts'
import { formatHours, formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useToken } from '../lib/session.ts'
import type { Claim, Desk, Meta } from '../lib/types.ts'
import { Card } from './Card.tsx'
import { DisputeAction } from './DisputeAction.tsx'
import { QrCode } from './QrCode.tsx'
import { ErrorState, Loading } from './States.tsx'

interface Pickup {
  code: string
  locked: boolean
  disputed: boolean
}

function Where({ at }: { at: Desk | undefined }) {
  if (!at) return null
  return (
    <p className="mt-4 border-t border-line pt-3 text-note">
      {at.place}
      <span className="block text-soft">{formatHours(at.hours)}</span>
    </p>
  )
}

/**
 * Large, in two halves so that it can be read out, with a QR code that staff can scan instead.
 * Only the claimant is ever sent it. In the QR code it follows `#`, which no server is sent.
 */
function Code({ code, desk, item }: { code: string; desk: string; item: string }) {
  const half = Math.ceil(code.length / 2)
  return (
    <>
      <h2 className="text-heading font-semibold">{t.pickup.show(desk)}</h2>
      <p className="sr-only">{t.pickup.codeIs(code.split('').join(' '))}</p>
      <p aria-hidden className="mt-4 flex justify-center gap-4.5 text-code font-extrabold tracking-wide tabular-nums">
        <span>{code.slice(0, half)}</span>
        <span>{code.slice(half)}</span>
      </p>
      <QrCode path={`/desk/items/${item}#code=${code}`} label={t.pickup.qr(item)} className="mx-auto mt-2 w-56" />
    </>
  )
}

/** A paid claim: the code, what to check first, and what to do if something is wrong. */
export function PickupSection({ claim, meta, desk }: { claim: Claim; meta: Meta; desk: string }) {
  const token = useToken()
  const pickup = useQuery({
    queryKey: ['pickup', claim.id, token],
    queryFn: ({ signal }) => api<Pickup>(`/claims/${claim.id}/pickup`, { signal }),
    // Not kept once the page is left.
    gcTime: 0,
    staleTime: 0,
  })

  if (!pickup.data) {
    return pickup.error ? (
      <ErrorState error={pickup.error} busy={pickup.isFetching} onRetry={() => void pickup.refetch()} />
    ) : (
      <Loading />
    )
  }
  const { code, locked, disputed } = pickup.data
  const amount = claim.payment?.amount ?? 0
  const dismissed = claim.dispute?.resolution === 'dismissed'
  const at = meta.desks.find((each) => each.id === claim.item.desk)

  return (
    <>
      <section className="rounded-lg bg-card p-4 text-center shadow-card">
        {disputed ? (
          <p>{t.pickup.yourReason(claim.dispute?.reason ?? '')}</p>
        ) : locked ? (
          <p role="alert" className="font-semibold text-red">
            {t.pickup.locked}
          </p>
        ) : (
          <Code code={code} desk={desk} item={claim.item.ref} />
        )}
        <Where at={at} />
      </section>
      {dismissed && !disputed && <p>{t.pickup.dismissed(claim.dispute?.note ?? '')}</p>}
      <p className="text-note text-soft">
        {amount > 0 ? `${t.pickup.held(formatKes(amount))} ${t.item.demoMoney}` : t.pickup.noFee}
      </p>
      {!disputed && (
        <Card title={t.pickup.checkTitle}>
          <p>{claim.item.walkIn || amount === 0 ? t.pickup.check : t.pickup.checkPaid}</p>
          <div className="mt-2">
            <DisputeAction claimId={claim.id} maxLength={meta.limits.text.reasonMax} />
          </div>
        </Card>
      )}
    </>
  )
}
