import type { ComponentProps, ReactNode } from 'react'

type Props = Omit<ComponentProps<'button'>, 'className' | 'aria-label'> & {
  label: string
  /** Lies over a photo, so it has a ground of its own. */
  floating?: boolean
  children: ReactNode
}

/** A button that shows only an icon, so it must be given a name. */
export function IconButton({ label, floating = false, children, type = 'button', ...rest }: Props) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      className={`press inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-md font-semibold hover:bg-wash ${floating ? 'bg-card shadow-float' : '-mx-2.5'}`}
    >
      {children}
    </button>
  )
}
