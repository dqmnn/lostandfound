import { useState } from 'react'
import { api } from '../lib/api.ts'
import { useAction } from '../lib/form.ts'
import { errorMessage } from '../lib/errors.ts'
import { t } from '../lib/i18n/index.ts'
import { useRefresh } from '../lib/queries.ts'
import type { Item } from '../lib/types.ts'
import { ActionBar } from './ActionBar.tsx'
import { Button, ButtonLink } from './Button.tsx'
import { Dialog } from './Dialog.tsx'

/** What the person who reported an item can still do with the report, if anything. */
export function OwnerActions({ item }: { item: Item }) {
  const [asking, setAsking] = useState(false)
  const { busy, failure, run, reset } = useAction()
  const refresh = useRefresh()

  const lost = item.type === 'lost'
  if (item.status !== (lost ? 'searching' : 'reported')) return null
  const words = lost ? t.owner.close : t.owner.withdraw

  return (
    <ActionBar>
      <div className="grid gap-2.5 mid:grid-cols-2 wide:grid-cols-1">
        <ButtonLink to={`/items/${item.ref}/${lost ? 'edit' : 'slip'}`}>{lost ? t.report.edit : t.slip.show}</ButtonLink>
        <Button variant="danger" onClick={() => setAsking(true)}>
          {words.action}
        </Button>
      </div>
      <Dialog
        open={asking}
        title={words.title}
        confirmLabel={words.action}
        cancelLabel={words.keep}
        danger
        busy={busy}
        error={failure ? errorMessage(failure) : undefined}
        onClose={() => {
          setAsking(false)
          reset()
        }}
        onConfirm={() =>
          void run(async () => {
            try {
              await api(`/items/${item.ref}/${lost ? 'close' : 'withdraw'}`, { method: 'POST' })
              setAsking(false)
            } finally {
              // Also after a refusal: the report may have changed under us.
              await refresh()
            }
          })
        }
      >
        <p>{words.text}</p>
      </Dialog>
    </ActionBar>
  )
}
