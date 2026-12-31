import type { Blocker } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { Dialog } from './Dialog.tsx'

export function LeaveDialog({ blocker, title = t.report.leaveTitle }: { blocker: Blocker; title?: string }) {
  return (
    <Dialog
      open={blocker.state === 'blocked'}
      title={title}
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
