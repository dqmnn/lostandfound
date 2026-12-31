import { useState, type ReactNode } from 'react'
import { errorMessage } from '../lib/errors.ts'
import { useAction } from '../lib/form.ts'
import { useRefresh } from '../lib/queries.ts'
import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'

interface Props {
  /** The button that asks, and the one that does it. */
  action: string
  /** Words for the button that asks, where they differ. */
  opener?: string
  variant?: 'danger' | 'text'
  title: string
  keep: string
  children: ReactNode
  /** Says whether what the dialog asks for has been filled in. */
  ready?: () => boolean
  /** Throws if it is refused. */
  perform: () => Promise<void>
}

/** A button for something that cannot be undone, which asks first and is sent once. */
export function ConfirmAction({ action, opener = action, variant = 'danger', title, keep, children, ready, perform }: Props) {
  const [asking, setAsking] = useState(false)
  const { busy, failure, run, reset } = useAction()
  const refresh = useRefresh()

  return (
    <>
      <Button variant={variant} onClick={() => setAsking(true)}>
        {opener}
      </Button>
      <Dialog
        open={asking}
        title={title}
        confirmLabel={action}
        cancelLabel={keep}
        danger
        busy={busy}
        error={failure ? errorMessage(failure) : undefined}
        onClose={() => {
          setAsking(false)
          reset()
        }}
        onConfirm={() => {
          if (ready && !ready()) return
          void run(async () => {
            try {
              await perform()
              setAsking(false)
            } finally {
              // Also after a refusal: it may have changed under us.
              await refresh()
            }
          })
        }}
      >
        {children}
      </Dialog>
    </>
  )
}
