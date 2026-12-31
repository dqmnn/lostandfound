import { Search } from 'lucide-react'
import { useId, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { readReference } from '../lib/desk.ts'
import { t } from '../lib/i18n/index.ts'
import type { Meta } from '../lib/types.ts'
import { Button } from './Button.tsx'

/** Opens the item whose reference is typed, as written on its tag. */
export function DeskSearch({ reference }: { reference: Meta['reference'] }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  const errorId = useId()
  const example = readReference('12', reference)!

  return (
    <form
      role="search"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        const ref = readReference(text, reference)
        setWrong(!ref)
        if (!ref) return
        setText('')
        void navigate({ pathname: `/desk/items/${ref}`, search: params.toString() })
      }}
    >
      {/* Outside the white box, so that the ring is seen on the band. */}
      <div className="rounded-md has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent">
        <div className="paper flex min-h-13 items-center gap-2.5 rounded-md border border-field bg-card pr-1 pl-3.5">
          <Search aria-hidden className="size-5 shrink-0 text-soft" />
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-label={t.desk.searchLabel}
            aria-invalid={wrong || undefined}
            aria-describedby={wrong ? errorId : undefined}
            placeholder={t.desk.searchPlaceholder(example)}
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="search"
            className="w-full flex-1 self-stretch bg-transparent text-button outline-none placeholder:text-soft"
          />
          <Button type="submit" variant="text">
            {t.desk.searchOpen}
          </Button>
        </div>
      </div>
      {wrong && (
        <p id={errorId} role="alert" className="paper mt-1.5 rounded-md bg-card px-3 py-2 text-note font-semibold text-red">
          {t.desk.searchInvalid(example)}
        </p>
      )}
    </form>
  )
}
