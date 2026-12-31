import { useRef, useState, type ReactNode } from 'react'
import { t } from '../lib/i18n/index.ts'
import { ConfirmAction } from './ConfirmAction.tsx'
import { Field } from './Field.tsx'

interface Props {
  action: string
  opener?: string
  variant?: 'danger' | 'text' | 'solid' | 'line'
  title: string
  keep: string
  /** What the box asks for. */
  label: string
  maxLength: number
  /** What will happen. */
  children: ReactNode
  perform: (words: string) => Promise<unknown>
  onOvertaken?: (error: unknown) => void
}

/** A confirmed action that needs a few words written first. */
export function ReasonAction({ label, maxLength, children, perform, ...rest }: Props) {
  const box = useRef<HTMLTextAreaElement>(null)
  const [words, setWords] = useState('')
  const [missing, setMissing] = useState(false)

  return (
    <ConfirmAction
      {...rest}
      ready={() => {
        const filled = words.trim() !== ''
        setMissing(!filled)
        if (!filled) box.current?.focus()
        return filled
      }}
      perform={async () => void (await perform(words.trim()))}
    >
      <div className="mb-3">{children}</div>
      <Field label={label} error={missing ? t.fields.required : undefined}>
        {(control) => (
          <textarea
            {...control}
            ref={box}
            rows={3}
            maxLength={maxLength}
            value={words}
            onChange={(event) => setWords(event.target.value)}
          />
        )}
      </Field>
    </ConfirmAction>
  )
}
