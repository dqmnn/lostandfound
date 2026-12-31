import type { ReactNode } from 'react'

/**
 * The main action of a screen, held at the bottom within reach of a thumb. It takes the place of
 * the bottom navigation on a phone, and sits in the page on a wide screen. Put it last in a
 * column that fills the page, so that it can stay at the bottom.
 */
export function ActionBar({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div
      data-action-bar
      className="sticky bottom-0 z-20 mt-auto border-t border-line bg-page px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] wide:static wide:mt-6 wide:border-0 wide:px-0 wide:pb-0"
    >
      {children}
      {note && <p className="mt-2 text-center text-sm text-soft">{note}</p>}
    </div>
  )
}
