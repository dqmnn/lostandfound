import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import { t } from '../lib/i18n/index.ts'

interface Props {
  /** The photo's address, or null if there is none to show. */
  src: string | null
  /** An ID card is drawn, and its photo is never shown here. */
  idCard?: boolean
  alt: string
  /** Load only when it is about to be seen. */
  lazy?: boolean
}

// Fixed proportions, so that nothing moves when the photo arrives.
const box = 'block aspect-[1/0.86] w-full overflow-hidden bg-line'
const drawn = 'flex flex-col items-center justify-center gap-1.5 bg-wash p-1 text-center text-xs font-semibold text-soft'

export function TagPicture({ src, idCard = false, alt, lazy = false }: Props) {
  const [failed, setFailed] = useState<string | null>(null)

  if (idCard) {
    return (
      <span className={`${box} ${drawn}`}>
        <svg viewBox="0 0 130 86" className="w-3/5" aria-hidden>
          <rect x="2" y="2" width="126" height="82" rx="8" className="fill-page stroke-soft" strokeWidth="3" />
          <path d="M16 20h32v40H16z" className="fill-field" />
          <path d="M58 24h56M58 40h44M58 56h50" className="stroke-field" strokeWidth="7" />
        </svg>
        {t.item.photoPrivate}
      </span>
    )
  }
  if (!src || failed === src) {
    return (
      <span className={`${box} ${drawn}`}>
        <ImageOff aria-hidden />
        {t.item.noPhoto}
      </span>
    )
  }
  return (
    <span className={box}>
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
