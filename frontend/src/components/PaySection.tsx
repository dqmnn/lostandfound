import { useState, type ReactNode } from 'react'
import { api } from '../lib/api.ts'
import { unclear } from '../lib/errors.ts'
import { useKeepFocus } from '../lib/focus.ts'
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
  const keepFocus = useKeepFocus()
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
      keepFocus()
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
      <div className="grid gap-4 px-4 pt-4 pb-6">
        <section className="rounded-lg bg-card p-4 shadow-card">
          <h2 className="text-heading font-semibold">{t.pickup.pay.heading}</h2>
          <p aria-hidden className="mt-2 text-page-title font-bold tracking-tight">
            {formatKes(amount)}
          </p>
          <p className="mt-2 text-note text-soft">{t.pickup.pay.amount(formatKes(amount))}</p>
          <Split
            finder={share.finder ? t.item.toFinder(formatNumber(share.finder)) : undefined}
            desk={t.item.toDesk(formatNumber(share.desk))}
          />
          <p className="mt-3 text-note font-semibold">{t.item.demoMoney}</p>
          {doubt && (
            <p role="status" className="mt-4 font-semibold">
              {t.pickup.pay[doubt]}
            </p>
          )}
          <FormError error={failure} />
        </section>
        {children}
      </div>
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
