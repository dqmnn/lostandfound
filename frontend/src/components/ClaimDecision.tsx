// The three things the desk can decide about a pending claim. Each says what it does first.
import { useRef, useState } from 'react'
import { api } from '../lib/api.ts'
import { formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { splitReward } from '../lib/money.ts'
import type { DeskClaim, DeskItem, Meta, WaiverReason } from '../lib/types.ts'
import { ActionBar } from './ActionBar.tsx'
import { ConfirmAction } from './ConfirmAction.tsx'
import { Field } from './Field.tsx'

interface Props {
  claim: DeskClaim
  name: string
  item: DeskItem
  meta: Meta
  /** Says what was done, as the claim leaves the screen. */
  onDone: (message: string) => void
  onOvertaken: (error: unknown) => void
}

const words = t.desk.claim

async function decide(claim: DeskClaim, decision: 'approve' | 'reject', body: object, done: () => void) {
  await api(`/desk/claims/${claim.id}/${decision}`, { method: 'POST', body })
  done()
}

function Reject({ claim, name, meta, onDone, onOvertaken }: Props) {
  const box = useRef<HTMLTextAreaElement>(null)
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)

  return (
    <ConfirmAction
      action={words.reject}
      title={words.rejectTitle(name)}
      keep={words.keep}
      onOvertaken={onOvertaken}
      ready={() => {
        const filled = reason.trim() !== ''
        setMissing(!filled)
        if (!filled) box.current?.focus()
        return filled
      }}
      perform={() => decide(claim, 'reject', { reason: reason.trim() }, () => onDone(words.rejected(name)))}
    >
      <p className="mb-3">{words.rejectText}</p>
      <Field label={words.rejectReason} error={missing ? t.fields.required : undefined}>
        {(control) => (
          <textarea
            {...control}
            ref={box}
            rows={3}
            maxLength={meta.limits.text.reasonMax}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
      </Field>
    </ConfirmAction>
  )
}

function Waive({ claim, name, item, meta, onDone, onOvertaken }: Props) {
  const box = useRef<HTMLSelectElement>(null)
  const [reason, setReason] = useState<WaiverReason | ''>(claim.waiverRequest?.reason ?? '')
  const [note, setNote] = useState('')
  const [missing, setMissing] = useState(false)
  const reasons: WaiverReason[] = item.category === 'id_card' ? ['id_card', 'hardship'] : ['hardship']

  return (
    <ConfirmAction
      action={words.waive}
      variant={claim.waiverRequest ? 'line' : 'text'}
      title={words.waiveTitle(name)}
      keep={words.keep}
      onOvertaken={onOvertaken}
      ready={() => {
        setMissing(!reason)
        if (!reason) box.current?.focus()
        return reason !== ''
      }}
      perform={() =>
        decide(claim, 'approve', { waiver: { reason, note: note.trim() || undefined } }, () => onDone(words.waived(name)))
      }
    >
      <p className="mb-3">{words.waiveText}</p>
      <div className="grid gap-3">
        <Field label={words.waiveReason} error={missing ? t.fields.required : undefined}>
          {(control) => (
            <select {...control} ref={box} value={reason} onChange={(event) => setReason(event.target.value as WaiverReason)}>
              <option value="">{words.waiveChoose}</option>
              {reasons.map((each) => (
                <option key={each} value={each}>
                  {words.waiveReasons[each]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={words.waiveNote}>
          {(control) => (
            <input
              {...control}
              maxLength={meta.limits.text.reasonMax}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          )}
        </Field>
      </div>
    </ConfirmAction>
  )
}

/** Approve and reject within reach of a thumb. An item held for someone else can only be rejected. */
export function ClaimDecision(props: Props) {
  const { claim, name, item, meta, onDone, onOvertaken } = props
  const reward = claim.lostReport.reward ?? 0
  const amount = item.walkIn ? splitReward(reward, meta.finderSharePercent).desk : reward

  if (item.status !== 'at_desk') {
    return (
      <div className="px-4 pb-4">
        <p className="mb-2 font-semibold">{words.held}</p>
        <Reject {...props} />
      </div>
    )
  }
  return (
    <>
      <div className="px-4 pb-4">
        <Waive {...props} />
      </div>
      <ActionBar>
        <div className="grid grid-cols-2 gap-2.5 wide:px-4">
          <ConfirmAction
            action={words.approve}
            variant="solid"
            title={words.approveTitle(name)}
            keep={words.keep}
            onOvertaken={onOvertaken}
            perform={() => decide(claim, 'approve', {}, () => onDone(words.approved(name)))}
          >
            <p>{words.approveText(formatKes(amount), meta.limits.approvalExpiryHours)}</p>
            {item.walkIn && <p className="mt-2 text-soft">{words.noFinder}</p>}
          </ConfirmAction>
          <Reject {...props} />
        </div>
      </ActionBar>
    </>
  )
}
