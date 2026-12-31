import {
  BookOpen,
  Cable,
  Glasses,
  Package,
  PencilRuler,
  ShieldCheck,
  Shirt,
  Smartphone,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { t } from '../lib/i18n/index.ts'
import type { Category } from '../lib/types.ts'

const icons: Record<Category, LucideIcon> = {
  electronics: Smartphone,
  light_electronics: Cable,
  accessories: Glasses,
  id_card: ShieldCheck,
  clothing: Shirt,
  books: BookOpen,
  stationery: PencilRuler,
  other: Package,
}

/** Faint enough to stay behind the photos beside them. */
const shades: Record<Category, string> = {
  electronics: '[--shade:var(--color-shade-steel)]',
  light_electronics: '[--shade:var(--color-shade-lilac)]',
  accessories: '[--shade:var(--color-shade-clay)]',
  id_card: '[--shade:var(--color-shade-mist)]',
  clothing: '[--shade:var(--color-shade-rose)]',
  books: '[--shade:var(--color-shade-blue)]',
  stationery: '[--shade:var(--color-shade-straw)]',
  other: '[--shade:var(--color-shade-steel)]',
}

interface Props {
  /** The photo's address, or null if there is none to show. */
  src: string | null
  /** An ID card's photo is never shown here. */
  category: Category
  alt: string
  /** Load only when it is about to be seen. */
  lazy?: boolean
  /** Too small for words: they are only read out. */
  small?: boolean
}

/** Always 4:3, so that every photo matches the next and nothing moves when one arrives. */
export function ItemPhoto({ src, category, alt, lazy = false, small = false }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  const idCard = category === 'id_card'

  if (idCard || !src || failed === src) {
    const Icon = icons[category]
    return (
      <span
        className={`shade ${shades[category]} flex aspect-4/3 w-full flex-col items-center justify-center gap-2 p-2 text-center text-sm font-medium`}
      >
        <Icon aria-hidden className={small ? 'size-6' : 'size-10'} strokeWidth={small ? 1.5 : 1.25} />
        <span className={idCard && !small ? undefined : 'sr-only'}>{idCard ? t.item.photoPrivate : t.item.noPhoto}</span>
      </span>
    )
  }
  return (
    <span className="block aspect-4/3 w-full overflow-hidden bg-wash">
      <img
        src={src}
        alt={alt}
        loading={lazy ? 'lazy' : undefined}
        onError={() => setFailed(src)}
        className="size-full object-cover"
      />
    </span>
  )
}
