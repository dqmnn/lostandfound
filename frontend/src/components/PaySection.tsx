import { useState, type ReactNode } from 'react'
import { api, ApiError } from '../lib/api.ts'
import { useAction } from '../lib/form.ts'
import { formatKes, formatNumber } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { splitReward } from '../lib/money.ts'
import { useRefresh } from '../lib/queries.ts'
import type { Claim, Meta } from '../lib/types.ts'
import { ActionBar } from './ActionBar.tsx'
import { Button } from './Button.tsx'
import { FormError } from './FormError.tsx'
import { Split } from './Split.tsx'

/** A request that got no clear answer may or may not have gone through. */
const unclear = (error: unknown) => !(error instanceof ApiError) || error.status === 0 || error.status >= 500

interface Props {
  claim: Claim
  meta: Meta
  /** Reads the claim again, and says whether that worked. */
  reload: () => Promise<boolean>
  /** Other things to do with the claim, above the main action. */
  children?: ReactNode
}

/** What is owed, and the button that pays it once. */
export function PaySection({ claim, meta, reload, children }: Props) {
  const { busy, failure, run } = useAction()
  const refresh = useRefresh()
  /** After a lost connection: the claim is not known yet, or has been read and is still unpaid. */
  const [doubt, setDoubt] = useState<'unknown' | 'unpaid' | null>(null)
  // Held until the page shows the paid claim, so that no tap in between pays again.
  const [settled, setSettled] = useState(false)
  const amount = claim.payment?.amount ?? 0
  const share = claim.item.walkIn ? { finder: 0, desk: amount } : splitReward(amount, meta.finderSharePercent)

  // Once it is read and paid, the page shows the code in place of this.
  const check = async () => setDoubt((await reload()) ? 'unpaid' : 'unknown')

  const pay = () =>
    run(async () => {
      setDoubt(null)
      try {
        const answer = await api<Claim>(`/claims/${claim.id}/pay`, { method: 'POST' })
        setSettled(answer.status === 'paid')
      } catch (error) {
        if (unclear(error)) return check()
        await refresh()
        throw error
      }
      await refresh()
    })

  return (
    <>
      <section className="mt-3 px-4 pb-6">
        <h2 className="mb-2 text-heading font-bold">{t.pickup.pay.heading}</h2>
        <p>{t.pickup.pay.amount(formatKes(amount))}</p>
        <Split
          finder={share.finder ? t.item.toFinder(formatNumber(share.finder)) : undefined}
          desk={t.item.toDesk(formatNumber(share.desk))}
        />
        <p className="mt-2 text-note text-soft">{t.item.demoMoney}</p>
        {doubt && (
          <p role="status" className="mt-4 font-semibold">
            {t.pickup.pay[doubt]}
          </p>
        )}
        <FormError error={failure} />
        <div className="mt-6">{children}</div>
      </section>
      <ActionBar>
        <div className="wide:px-4">
          {doubt === 'unknown' ? (
            <Button busy={busy} onClick={() => void run(check)}>
              {t.pickup.pay.check}
            </Button>
          ) : (
            <Button busy={busy || settled} onClick={() => void pay()}>
              {busy || settled ? t.pickup.pay.paying : t.pickup.pay.action(formatKes(amount))}
            </Button>
          )}
        </div>
      </ActionBar>
    </>
  )
}
