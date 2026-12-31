import { X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { t } from '../lib/i18n/index.ts'
import { IconButton } from './IconButton.tsx'
import { Modal } from './Modal.tsx'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** Slides up from the bottom on a phone; sits in the middle on a wide screen. */
export function Sheet({ open, onClose, title, children }: Props) {
  const titleId = useId()
  if (!open) return null
  return (
    <Modal
      onClose={onClose}
      labelledBy={titleId}
      dismissable
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none sheet rounded-t-lg bg-card shadow-float wide:m-auto wide:max-w-md wide:rounded-lg"
    >
      <div className="px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-heading font-bold">
            {title}
          </h2>
          <IconButton label={t.close} onClick={onClose}>
            <X aria-hidden />
          </IconButton>
        </div>
        {children}
      </div>
    </Modal>
  )
}
