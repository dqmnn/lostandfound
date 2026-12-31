import { ChevronRight } from 'lucide-react'
import { Link, type LinkProps } from 'react-router-dom'
import { buttonClass } from './buttonClass.ts'

interface Props extends Pick<LinkProps, 'to' | 'aria-current'> {
  action: string
  /** Which row it is, read out after the action. */
  about: string
  /** It only opens the row, so a chevron says enough. The action is still read out. */
  plain?: boolean
}

/** The link at the end of a row. */
export function RowLink({ action, about, plain = false, ...link }: Props) {
  return (
    <Link {...link} className={`${buttonClass({ variant: 'text' })} whitespace-nowrap ${plain ? '-mr-3' : ''}`}>
      {plain && <ChevronRight aria-hidden className="size-5 text-soft" />}
      <span className={plain ? 'sr-only' : undefined}>
        {action} <span className="sr-only">{about}</span>
      </span>
    </Link>
  )
}
