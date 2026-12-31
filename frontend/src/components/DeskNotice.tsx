import { useEffect, useRef } from 'react'

export interface Notice {
  text: string
  /** Something was not done, or may not have been. */
  problem?: boolean
}

/** What has just happened, brought into view and read out: the button pressed may be gone. */
export function DeskNotice({ notice }: { notice: Notice | null }) {
  const box = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (!notice) return
    box.current?.scrollIntoView?.({ block: 'nearest' })
    box.current?.focus({ preventScroll: true })
  }, [notice])

  if (!notice) return null
  return (
    <p
      ref={box}
      tabIndex={-1}
      role={notice.problem ? 'alert' : 'status'}
      className={`mt-3 rounded-lg bg-card p-4 font-semibold shadow-card outline-none ${notice.problem ? 'text-red' : ''}`}
    >
      {notice.text}
    </p>
  )
}
