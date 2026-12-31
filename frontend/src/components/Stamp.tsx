/** An ink stamp, for the large tag only. `fresh` presses it in once, when the status has just changed. */
export function Stamp({ children, fresh = false }: { children: string; fresh?: boolean }) {
  return (
    <span
      className={`inline-block -rotate-7 rounded-sm border-[3px] border-current bg-page/85 px-2.5 pt-1.5 pb-1 text-right text-stamp font-extrabold text-stamp condensed ${fresh ? 'stamp-press' : ''}`}
    >
      {children}
    </span>
  )
}
