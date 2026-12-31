// What can be done with an item on the shelf besides claims: move it, or dispose of it.
import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api.ts'
import { t } from '../lib/i18n/index.ts'
import type { DeskItem, Meta, User } from '../lib/types.ts'
import { ConfirmAction } from './ConfirmAction.tsx'
import { Field } from './Field.tsx'
import { ReasonAction } from './ReasonAction.tsx'

interface Props {
  item: DeskItem
  meta: Meta
  user: User
  onDone: (message: string) => void
  onOvertaken: (error: unknown) => void
}

function Move({ item, meta, onOvertaken }: Props) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const box = useRef<HTMLSelectElement>(null)
  const [to, setTo] = useState('')
  const [missing, setMissing] = useState(false)
  const words = t.desk.move
  const others = meta.desks.filter((each) => each.id !== item.desk)
  if (!others.length) return null

  return (
    <ConfirmAction
      action={words.confirm}
      opener={words.action}
      variant="line"
      title={words.title}
      keep={words.keep}
      onOvertaken={onOvertaken}
      ready={() => {
        setMissing(!to)
        if (!to) box.current?.focus()
        return to !== ''
      }}
      perform={async () => {
        await api(`/desk/items/${item.ref}/move`, { method: 'POST', body: { desk: to } })
        const desk = others.find((each) => each.id === to)!.name
        // Before the item is read again: its old desk may no longer see it.
        await navigate(`${pathname}${search}`, { replace: true, state: { done: 'moved', desk } })
      }}
    >
      <p className="mb-3">{words.text}</p>
      <Field label={words.to} error={missing ? t.fields.required : undefined}>
        {(control) => (
          <select {...control} ref={box} value={to} onChange={(event) => setTo(event.target.value)}>
            <option value="">{words.choose}</option>
            {others.map((each) => (
              <option key={each.id} value={each.id}>
                {each.name}
              </option>
            ))}
          </select>
        )}
      </Field>
    </ConfirmAction>
  )
}

export function ItemActions(props: Props) {
  const { item, meta, user, onDone, onOvertaken } = props
  const words = t.desk.dispose

  return (
    <div className="mt-2.5 grid gap-2.5">
      <Move {...props} />
      {item.disposable && user.role !== 'admin' && (
        <p className="text-soft">{words.waiting(meta.limits.disposalAfterDays)}</p>
      )}
      {item.disposable && user.role === 'admin' && (
        <ReasonAction
          action={words.action}
          title={words.title}
          keep={words.keep}
          label={words.reason}
          maxLength={meta.limits.text.reasonMax}
          onOvertaken={onOvertaken}
          perform={async (reason) => {
            await api(`/admin/items/${item.ref}/dispose`, { method: 'POST', body: { reason } })
            onDone(words.done(item.ref))
          }}
        >
          <p>{words.text}</p>
        </ReasonAction>
      )}
    </div>
  )
}
