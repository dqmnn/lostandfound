import { useState, type ReactNode } from 'react'
import { errorMessage, overtaken } from '../lib/errors.ts'
import { useKeepFocus } from '../lib/focus.ts'
import { useAction } from '../lib/form.ts'
import { useRefresh } from '../lib/queries.ts'
import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'

interface Props {
  /** The button that asks, and the one that does it. */
  action: string
  /** Words for the button that asks, where they differ. */
  opener?: string
  /** `solid` and `line` are for what takes nothing away. */
  variant?: 'danger' | 'text' | 'solid' | 'line'
  title: string
  keep: string
  children: ReactNode
  /** Says whether what the dialog asks for has been filled in. */
  ready?: () => boolean
  /** Throws if it is refused. */
  perform: () => Promise<void>
  /**
   * Told, in place of the dialog, when what was on screen may be out of date. The page reads it
   * again and may no longer have this button, so it says so itself.
   */
  onOvertaken?: (error: unknown) => void
}

/** A button for something that cannot be undone, which asks first and is sent once. */
export function ConfirmAction(props: Props) {
  const { action, opener = action, variant = 'danger', title, keep, children, ready, perform, onOvertaken } = props
  const [asking, setAsking] = useState(false)
  const { busy, failure, run, reset } = useAction()
  const refresh = useRefresh()
  const keepFocus = useKeepFocus()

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
        danger={variant === 'danger' || variant === 'text'}
        busy={busy}
        error={failure ? errorMessage(failure) : undefined}
        onClose={() => {
          setAsking(false)
          reset()
        }}
        onConfirm={() => {
          if (ready && !ready()) return
          keepFocus()
          void run(async () => {
            try {
              await perform()
              setAsking(false)
            } catch (error) {
              if (!onOvertaken || !overtaken(error)) throw error
              setAsking(false)
              onOvertaken(error)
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
