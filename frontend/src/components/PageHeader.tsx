import type { ReactNode } from 'react'
import { BackButton } from './BackButton.tsx'
import { WakingNotice } from './WakingNotice.tsx'

/** As wide as what is below it, so that the title stands above its page. */
const widths = { full: '', list: 'mx-auto max-w-2xl', form: 'mx-auto max-w-md' }

interface Props {
  /** The page's `h1`. Leave out where the page draws its own. */
  title?: string
  /** Where "Back" goes when the person arrived from outside the app. Leave out for no button. */
  back?: string
  end?: ReactNode
  /** `p` where the page's heading comes later, as beside an open item. */
  as?: 'h1' | 'p'
  width?: keyof typeof widths
  /** Beside a list on a wide screen, where the band is above both. */
  pane?: boolean
  /** A quiet line below the title. */
  under?: ReactNode
  /** A search box: below the title on a phone, beside it on a wide screen. */
  search?: ReactNode
  /** Last in the band, such as tabs. */
  children?: ReactNode
}

/** The graphite band at the top of a page, and below it why nothing may have come yet. */
export function PageHeader({ title, back, end, as: Heading = 'h1', width = 'full', pane = false, under, search, children }: Props) {
  return (
    <>
      <div className={pane ? 'max-wide:band' : 'band'}>
        <div className={`${widths[width]} ${children ? '' : 'pb-2'}`}>
          <div className={search ? 'wide:grid wide:grid-cols-[1fr_30rem] wide:items-center wide:pt-3' : ''}>
            <div>
              <div className="flex min-h-16 flex-wrap items-center gap-x-2 px-4 pt-2">
                {back !== undefined && (
                  <span className="print:hidden">
                    <BackButton to={back} />
                  </span>
                )}
                {title && (
                  // A main page has a larger title than one that is gone back from.
                  <Heading className={`py-1 font-bold tracking-tight ${back === undefined ? 'text-page-title' : 'text-title'}`}>
                    {title}
                  </Heading>
                )}
                {end && <div className="ml-auto flex items-center gap-3">{end}</div>}
              </div>
              {under && <div className="-mt-2 mb-1 px-4">{under}</div>}
            </div>
            {search && <div className="mx-4 max-w-xl">{search}</div>}
          </div>
          {children && <div className="mt-2 px-4">{children}</div>}
        </div>
      </div>
      {/* The band above the list has its own on a wide screen. */}
      <div className={pane ? 'contents wide:hidden' : 'contents'}>
        <WakingNotice />
      </div>
    </>
  )
}
