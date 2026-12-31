import { usePhoto } from '../lib/photo.ts'
import type { Item } from '../lib/types.ts'
import { ItemPhoto } from './ItemPhoto.tsx'

/** An item's photo at the start of a row in a list. The row's words name the item. */
export function RowPhoto({ item }: { item: Pick<Item, 'photo' | 'category' | 'status'> }) {
  // A photo is public only while its item is listed.
  const isListed = item.status === 'at_desk' || item.status === 'searching'
  const src = usePhoto(item.category === 'id_card' ? null : item.photo, !isListed)
  return (
    <span aria-hidden className="block w-18 overflow-hidden rounded-md">
      <ItemPhoto src={src} category={item.category} alt="" lazy small />
    </span>
  )
}
