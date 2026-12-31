import { useEffect, useRef, type ReactNode } from 'react'

export interface ModalProps {
  onClose: () => void
  /** While true it cannot be closed, because something is being done. */
  busy?: boolean
  labelledBy: string
  className: string
  /** A click outside closes it. */
  dismissable?: boolean
  children: ReactNode
}

/**
 * The native modal `dialog`: the rest of the page cannot be reached, and Escape closes it.
 * Mounted only while open. The element with `data-autofocus` gets the focus first.
 */
export function Modal({ onClose, busy = false, labelledBy, className, dismissable = false, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => {
      dialog.close()
      // The browser does this for `close()` only while the dialog is still on the page.
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={`text-ink backdrop:bg-ink/50 ${className}`}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      onClick={(event) => {
        if (dismissable && !busy && event.target === event.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
