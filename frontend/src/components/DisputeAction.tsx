import { useRef, useState } from 'react'
import { api } from '../lib/api.ts'
import { t } from '../lib/i18n/index.ts'
import { ConfirmAction } from './ConfirmAction.tsx'
import { Field } from './Field.tsx'

/** A problem after paying: pickup is blocked until an admin decides. */
export function DisputeAction({ claimId, maxLength }: { claimId: string; maxLength: number }) {
  const box = useRef<HTMLTextAreaElement>(null)
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)

  return (
    <ConfirmAction
      action={t.pickup.dispute.action}
      opener={t.pickup.dispute.open}
      variant="text"
      title={t.pickup.dispute.title}
      keep={t.pickup.dispute.keep}
      ready={() => {
        const filled = reason.trim() !== ''
        setMissing(!filled)
        if (!filled) box.current?.focus()
        return filled
      }}
      perform={() => api(`/claims/${claimId}/dispute`, { method: 'POST', body: { reason: reason.trim() } })}
    >
      <p className="mb-3">{t.pickup.dispute.text}</p>
      <Field label={t.pickup.dispute.reason} error={missing ? t.fields.required : undefined}>
        {(control) => (
          <textarea
            {...control}
            ref={box}
            rows={3}
            maxLength={maxLength}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
      </Field>
    </ConfirmAction>
  )
}
