// The counter: the owner's code, and what else can be done with a claim waiting to be collected.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../lib/api.ts'
import { errorMessage, overtaken } from '../lib/errors.ts'
import { useAction } from '../lib/form.ts'
import { formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useRefresh } from '../lib/queries.ts'
import { forgetScan, useScanned } from '../lib/scan.ts'
import type { DeskClaim, DeskItem, Meta, User } from '../lib/types.ts'
import { Button } from './Button.tsx'
import { buttonClass } from './buttonClass.ts'
import { Card } from './Card.tsx'
import { ConfirmAction } from './ConfirmAction.tsx'
import { Dialog } from './Dialog.tsx'
import { Field } from './Field.tsx'
import { ReasonAction } from './ReasonAction.tsx'

const words = t.desk.pickup

interface Props {
  item: DeskItem
  claim: DeskClaim
  meta: Meta
  user: User
  onDone: (message: string) => void
  onOvertaken: (error: unknown) => void
}

export function HandOver({ item, claim, meta, user, onDone, onOvertaken }: Props) {
  const refresh = useRefresh()
  const { busy, failure, run, reset } = useAction()
  const box = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState('')
  const [asking, setAsking] = useState(false)
  const [short, setShort] = useState(false)
  const digits = meta.limits.pickupCodeDigits
  const name = claim.claimant?.name ?? t.desk.claim.unnamed
  const amount = claim.payment?.amount ?? 0
  const disputed = claim.payment?.status === 'disputed'
  const open = !disputed && !claim.locked

  // A scanned code goes into the box once. Nothing is sent until staff press the button.
  const scanned = useScanned(item.ref)
  const [seen, setSeen] = useState<string | null>(null)
  if (scanned !== seen) {
    setSeen(scanned)
    if (scanned?.length === digits) setCode(scanned)
  }
  useEffect(() => {
    if (scanned) forgetScan()
  }, [scanned])

  // Back to the box after a wrong code, once the dialog has handed the focus back to its button.
  useEffect(() => {
    if (failure) box.current?.focus()
  }, [failure])

  const reissue = (
    <ConfirmAction
      action={words.reissue}
      variant={claim.locked ? 'solid' : 'line'}
      title={words.reissueTitle}
      keep={words.keep}
      onOvertaken={onOvertaken}
      perform={async () => {
        await api(`/desk/claims/${claim.id}/reissue-code`, { method: 'POST' })
        setCode('')
        reset()
        onDone(words.reissued)
      }}
    >
      <p>{words.reissueText}</p>
    </ConfirmAction>
  )

  const handOver = () =>
    run(async () => {
      try {
        await api('/desk/pickup', { method: 'POST', body: { ref: item.ref, code } })
      } catch (error) {
        setAsking(false)
        const wrong = error instanceof ApiError && (error.code === 'WRONG_CODE' || error.code === 'CODE_LOCKED')
        if (wrong) {
          setCode('')
          await refresh()
        } else if (overtaken(error)) {
          onOvertaken(error)
          await refresh()
        }
        throw error
      }
      setAsking(false)
      onDone(words.done(item.ref))
      await refresh()
    })

  return (
    <>
      <div className="px-4 pt-4 pb-4">
        <Card title={words.heading}>
          {claim.uncollected && (
            <p className="mb-2 font-semibold">{words.uncollected(meta.limits.collectionFlagDays)}</p>
          )}
          {disputed ? (
            <>
              <p className="font-semibold text-red">{words.disputed}</p>
              {claim.dispute && <p className="mt-2">{words.reason(claim.dispute.reason)}</p>}
              {user.role === 'admin' && (
                <Link to="/admin/disputes" className={buttonClass({ variant: 'text' })}>
                  {words.decide}
                </Link>
              )}
            </>
          ) : claim.locked ? (
            <>
              <p className="mb-3 font-semibold text-red">{words.locked}</p>
              {reissue}
            </>
          ) : (
            <>
              <p className="mb-3">{words.look(name)}</p>
              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault()
                  const complete = code.length === digits
                  setShort(!complete)
                  if (complete) setAsking(true)
                  else box.current?.focus()
                }}
              >
                <Field
                  label={words.code}
                  hint={words.codeHint(digits)}
                  error={short ? words.codeShort(digits) : failure ? errorMessage(failure) : undefined}
                >
                  {(control) => (
                    <input
                      {...control}
                      ref={box}
                      value={code}
                      // Spaces and dashes in a pasted code are dropped before it is cut to length.
                      onChange={(event) => {
                        setCode(event.target.value.replace(/\D/g, '').slice(0, digits))
                        setShort(false)
                      }}
                      inputMode="numeric"
                      autoComplete="off"
                      className="control text-center text-code! font-extrabold"
                    />
                  )}
                </Field>
                <div className="mt-3">
                  <Button type="submit" busy={busy}>
                    {words.send}
                  </Button>
                </div>
              </form>
              <p className="mt-2 text-note text-soft">{amount ? words.held(formatKes(amount)) : words.free}</p>
            </>
          )}
        </Card>
        {!disputed && (
          <div className="mt-3 grid gap-2.5">
            {open && reissue}
            <ReasonAction
              action={amount ? words.refund : words.cancel}
              title={amount ? words.refundTitle : words.cancelTitle}
              keep={words.keep}
              label={words.refundReason}
              maxLength={meta.limits.text.reasonMax}
              onOvertaken={onOvertaken}
              perform={async (reason) => {
                await api(`/desk/claims/${claim.id}/refund`, { method: 'POST', body: { reason } })
                onDone(words.refunded)
              }}
            >
              <p>{amount ? words.refundText(formatKes(amount)) : words.cancelText}</p>
            </ReasonAction>
          </div>
        )}
      </div>
      <Dialog
        open={asking}
        title={words.confirmTitle(name)}
        confirmLabel={words.confirm}
        cancelLabel={words.keep}
        busy={busy}
        onConfirm={() => void handOver()}
        onClose={() => setAsking(false)}
      >
        <p>{words.confirmText}</p>
      </Dialog>
    </>
  )
}
