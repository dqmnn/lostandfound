import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { t } from '../lib/i18n/index.ts'

interface Props {
  /** What is being searched for now. */
  value: string
  placeholder: string
  maxLength: number
  /** Called once typing pauses, or at once on Enter. */
  onSearch: (text: string) => void
}

const pauseMs = 300

export function SearchBox({ value, placeholder, maxLength, onSearch }: Props) {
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
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(draft.text.trim())
      }}
    >
      <label className="flex min-h-13.5 items-center gap-2.5 rounded-md border-2 border-ink px-3.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-stamp">
        <Search aria-hidden className="shrink-0" />
        <span className="sr-only">{t.browse.searchLabel}</span>
        <input
          type="search"
          value={draft.text}
          onChange={(event) => setDraft({ for: value, text: event.target.value })}
          placeholder={placeholder}
          maxLength={maxLength}
          autoComplete="off"
          enterKeyHint="search"
          className="w-full flex-1 self-stretch bg-transparent text-button outline-none placeholder:text-soft"
        />
      </label>
    </form>
  )
}
