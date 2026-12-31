import { useQueryClient } from '@tanstack/react-query'
import { useKeepFocus } from '../lib/focus.ts'
import { t } from '../lib/i18n/index.ts'
import { useWaking, waitAgain, type Waking } from '../lib/waking.ts'
import { Button } from './Button.tsx'

function TryAgain() {
  const client = useQueryClient()
  const keepFocus = useKeepFocus()
  const tryAgain = async () => {
    keepFocus()
    await client.cancelQueries()
    waitAgain()
    await client.refetchQueries({ type: 'active' })
  }
  return (
    <Button variant="line" onClick={() => void tryAgain()}>
      {t.retry}
    </Button>
  )
}

function Notice({ waking }: { waking: Waking }) {
  const { title, hint } = t.waking[waking]
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-4 print:hidden">
      <div className="rounded-lg bg-card p-4 shadow-card">
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-note text-soft">{hint}</p>
        {waking === 'silent' ? (
          <div className="mt-3">
            <TryAgain />
          </div>
        ) : (
          // Shows that something goes on, not how far it is, which nobody knows.
          <div aria-hidden className="mt-3 h-1 overflow-hidden bg-wash">
            <div className="moving h-full w-1/3 bg-accent motion-reduce:w-full" />
          </div>
        )}
      </div>
    </div>
  )
}

/** Says why nothing has come yet while the API starts, and goes as soon as it answers. */
export function WakingNotice() {
  const waking = useWaking()
  // There from the start: a screen reader can miss words that come together with their region.
  return <div role="status">{waking && <Notice waking={waking} />}</div>
}
