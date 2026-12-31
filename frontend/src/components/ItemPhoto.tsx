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

interface Props {
  /** The photo's address, or null if there is none to show. */
  src: string | null
  /** An ID card's photo is never shown here. */
  category: Category
  alt: string
  /** Load only when it is about to be seen. */
  lazy?: boolean
}

/** Always 4:3, so that every photo matches the next and nothing moves when one arrives. */
export function ItemPhoto({ src, category, alt, lazy = false }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  const idCard = category === 'id_card'

  if (idCard || !src || failed === src) {
    const Icon = icons[category]
    return (
      <span className="flex aspect-4/3 w-full flex-col items-center justify-center gap-2 bg-accent-soft p-2 text-center text-sm font-medium text-accent">
        <Icon aria-hidden className="size-8" strokeWidth={1.5} />
        {idCard ? t.item.photoPrivate : t.item.noPhoto}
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
