import { Search } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { t } from '../lib/i18n/index.ts'

interface Props {
  /** What is being searched for now. */
  value: string
  placeholder: string
  maxLength: number
  /** Called once typing pauses, or at once on Enter. */
  onSearch: (text: string) => void
  /** A button at the end of the box. */
  end?: ReactNode
}

const pauseMs = 300

export function SearchBox({ value, placeholder, maxLength, onSearch, end }: Props) {
  const [draft, setDraft] = useState({ for: value, text: value })
  // The search changed from outside, as with Back or "Clear filters": the box follows.
  if (draft.for !== value) setDraft({ for: value, text: draft.text.trim() === value ? draft.text : value })

  useEffect(() => {
    if (draft.text.trim() === value) return
    const timer = setTimeout(() => onSearch(draft.text.trim()), pauseMs)
    return () => clearTimeout(timer)
  }, [draft.text, value, onSearch])

  return (
    <form
      role="search"
      className="rounded-md has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(draft.text.trim())
      }}
    >
      <div className="paper flex min-h-13 items-center rounded-md border border-field bg-card">
        <label className="flex flex-1 items-center gap-2.5 self-stretch pl-3.5">
          <Search aria-hidden className="size-5 shrink-0 text-soft" />
          <span className="sr-only">{t.browse.searchLabel}</span>
          <input
            type="search"
            value={draft.text}
            onChange={(event) => setDraft({ for: value, text: event.target.value })}
            placeholder={placeholder}
            maxLength={maxLength}
            autoComplete="off"
            enterKeyHint="search"
            className="w-full flex-1 self-stretch bg-transparent outline-none placeholder:text-soft"
          />
        </label>
        {end && <div className="px-3.5">{end}</div>}
      </div>
    </form>
  )
}
