import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api.ts'
import { formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useToken } from '../lib/session.ts'
import type { Claim, Meta } from '../lib/types.ts'
import { DisputeAction } from './DisputeAction.tsx'
import { QrCode } from './QrCode.tsx'
import { ErrorState, Loading } from './States.tsx'

interface Pickup {
  code: string
  locked: boolean
  disputed: boolean
}

/**
 * Large, in two halves so that it can be read out, with a QR code that staff can scan instead.
 * Only the claimant is ever sent it. In the QR code it follows `#`, which no server is sent.
 */
function Code({ code, desk, item }: { code: string; desk: string; item: string }) {
  const half = Math.ceil(code.length / 2)
  return (
    <>
      <div className="-mx-4 bg-stamp px-4 pt-5 pb-30 text-center text-page wide:mx-0 wide:rounded-t-md">
        <p>{t.pickup.show(desk)}</p>
        <p className="sr-only">{t.pickup.codeIs(code.split('').join(' '))}</p>
        <p aria-hidden className="mt-3 flex justify-center gap-4.5 text-code font-extrabold condensed-ref">
          <span>{code.slice(0, half)}</span>
          <span>{code.slice(half)}</span>
        </p>
      </div>
      <div className="relative -mt-24">
        <QrCode path={`/desk/items/${item}#code=${code}`} label={t.pickup.qr(item)} className="mx-auto w-50" />
      </div>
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

  return (
    <>
      {disputed ? (
        <p className="mt-4 rounded-md bg-wash p-3">{t.pickup.yourReason(claim.dispute?.reason ?? '')}</p>
      ) : locked ? (
        <p role="alert" className="mt-4 font-semibold text-red">
          {t.pickup.locked}
        </p>
      ) : (
        <div className="mt-4">
          <Code code={code} desk={desk} item={claim.item.ref} />
        </div>
      )}
      {dismissed && !disputed && <p className="mt-4">{t.pickup.dismissed(claim.dispute?.note ?? '')}</p>}
      <p className="mt-3 text-soft">
        {amount > 0 ? `${t.pickup.held(formatKes(amount))} ${t.item.demoMoney}` : t.pickup.noFee}
      </p>
      {!disputed && (
        <section>
          <h2 className="mt-6 mb-2 text-heading font-bold">{t.pickup.checkTitle}</h2>
          <p>{claim.item.walkIn || amount === 0 ? t.pickup.check : t.pickup.checkPaid}</p>
          <div className="mt-2">
            <DisputeAction claimId={claim.id} maxLength={meta.limits.text.reasonMax} />
          </div>
        </section>
      )}
    </>
  )
}
