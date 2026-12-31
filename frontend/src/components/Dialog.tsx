import { useId, type ReactNode } from 'react'
import { Button } from './Button.tsx'
import { Modal } from './Modal.tsx'

interface Props {
  open: boolean
  title: string
  /** What will happen, and that it cannot be undone. */
  children: ReactNode
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onClose: () => void
  /** The action takes something away. */
  danger?: boolean
  busy?: boolean
  error?: string | undefined
}

/** Only to confirm something that cannot be undone. The safe choice is focused first. */
export function Dialog({ open, title, children, confirmLabel, cancelLabel, ...props }: Props) {
  const titleId = useId()
  if (!open) return null
  const { onConfirm, onClose, danger = false, busy = false, error } = props
  return (
    <Modal
      onClose={onClose}
      busy={busy}
      labelledBy={titleId}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm rounded-md bg-page p-4 shadow-float"
    >
      <h2 id={titleId} className="mb-2 text-heading font-bold">
        {title}
      </h2>
      <div>{children}</div>
      {error && (
        <p role="alert" className="mt-3 font-semibold text-red">
          {error}
        </p>
      )}
      <div className="mt-4 grid gap-2.5">
        <Button variant={danger ? 'danger' : 'solid'} busy={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="line" data-autofocus disabled={busy} onClick={onClose}>
          {cancelLabel}
        </Button>
      </div>
    </Modal>
  )
}
