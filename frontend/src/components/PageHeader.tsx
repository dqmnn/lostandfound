import type { ReactNode } from 'react'
import { BackButton } from './BackButton.tsx'

interface Props {
  /** The page's `h1`. Leave out where the page draws its own. */
  title?: string
  /** Where "Back" goes when the person arrived from outside the app. Leave out for no button. */
  back?: string
  end?: ReactNode
  /** `p` where the page's heading comes later, as beside an open item. */
  as?: 'h1' | 'p'
}

export function PageHeader({ title, back, end, as: Heading = 'h1' }: Props) {
  return (
    <div className="flex min-h-16 flex-wrap items-center gap-x-2 px-4 pt-2">
      {back !== undefined && <BackButton to={back} />}
      {title && (
        // A main page has a larger title than one that is gone back from.
        <Heading className={`py-1 font-bold tracking-tight ${back === undefined ? 'text-page-title' : 'text-title'}`}>{title}</Heading>
      )}
      {end && <div className="ml-auto flex items-center gap-3">{end}</div>}
    </div>
  )
}
