import { api } from '../lib/api.ts'
import { t } from '../lib/i18n/index.ts'
import type { Item } from '../lib/types.ts'
import { ActionBar } from './ActionBar.tsx'
import { ButtonLink } from './Button.tsx'
import { ConfirmAction } from './ConfirmAction.tsx'

/** What the person who reported an item can still do with the report, if anything. */
export function OwnerActions({ item }: { item: Item }) {
  const lost = item.type === 'lost'
  if (item.status !== (lost ? 'searching' : 'reported')) return null
  const words = lost ? t.owner.close : t.owner.withdraw

  return (
    <ActionBar>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2.5">
        <ButtonLink to={`/items/${item.ref}/${lost ? 'edit' : 'slip'}`}>{lost ? t.report.edit : t.slip.show}</ButtonLink>
        <ConfirmAction
          action={words.action}
          title={words.title}
          keep={words.keep}
          perform={() => api(`/items/${item.ref}/${lost ? 'close' : 'withdraw'}`, { method: 'POST' })}
        >
          <p>{words.text}</p>
        </ConfirmAction>
      </div>
    </ActionBar>
  )
}
