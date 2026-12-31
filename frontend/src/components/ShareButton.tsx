import { Share } from 'lucide-react'
import { useState } from 'react'
import { t } from '../lib/i18n/index.ts'
import { IconButton } from './IconButton.tsx'

/** Uses the phone's share sheet, or copies the address where there is none. */
export function ShareButton({ title }: { title: string }) {
  const [said, setSaid] = useState('')

  async function share() {
    const url = location.href
    if (typeof navigator.share === 'function') {
      // Closing the share sheet rejects, which is not a failure.
      await navigator.share({ title, url }).catch(() => undefined)
      return
    }
    setSaid('')
    try {
      await navigator.clipboard.writeText(url)
      setSaid(t.item.linkCopied)
    } catch {
      setSaid(t.item.copyFailed)
    }
  }

  return (
    <>
      <span role="status" className="mr-4 text-sm text-soft">
        {said}
      </span>
      <IconButton label={t.item.share} onClick={() => void share()}>
        <Share aria-hidden />
      </IconButton>
    </>
  )
}
