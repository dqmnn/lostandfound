import { useId } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import type { Category } from '../lib/types.ts'
import { ItemPhoto } from './ItemPhoto.tsx'

interface Props {
  to: string
  photo: string | null
  category: Category
  title: string
  place: string
  date: string
  /** What is offered for a lost item. */
  reward?: string | undefined
}

/** One item in a list: its photo, with the words beneath. All of it is one link, named after the item. */
export function ItemCard({ to, photo, category, title, place, date, reward }: Props) {
  const id = useId()
  return (
    <Link
      to={to}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-more`}
      className="press group block h-full rounded-lg"
    >
      <span className="block overflow-hidden rounded-lg shadow-card">
        <ItemPhoto src={photo} category={category} alt="" lazy />
      </span>
      <h2
        id={`${id}-title`}
        className="mt-3 px-0.5 text-base leading-tight font-semibold tracking-tight underline-offset-3 group-hover:underline"
      >
        {title}
      </h2>
      <span id={`${id}-more`} className="block px-0.5 text-sm">
        <span className="mt-1 block text-soft">{t.item.placeAndDate(place, date)}</span>
        {reward && <span className="mt-1 block font-semibold">{reward}</span>}
      </span>
    </Link>
  )
}
