import type { Blocker } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { Dialog } from './Dialog.tsx'

export function LeaveDialog({ blocker }: { blocker: Blocker }) {
  return (
    <Dialog
      open={blocker.state === 'blocked'}
      title={t.report.leaveTitle}
      confirmLabel={t.report.leave}
      cancelLabel={t.report.stay}
      danger
      onConfirm={() => blocker.proceed?.()}
      onClose={() => blocker.reset?.()}
    >
      <p>{t.report.leaveText}</p>
    </Dialog>
  )
}
