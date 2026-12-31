import { LoaderCircle } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { buttonClass, type ButtonLook } from './buttonClass.ts'

type Props = Omit<ComponentProps<'button'>, 'className'> & ButtonLook & { busy?: boolean }

/**
 * `busy` blocks a second press without taking the focus away, which `disabled` would.
 * Say what is happening in the label if it can take long.
 */
export function Button({ variant, inline, busy = false, type = 'button', onClick, children, ...rest }: Props) {
  return (
    <button
      {...rest}
      type={type}
      className={buttonClass({ variant, inline })}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={(event) => (busy ? event.preventDefault() : onClick?.(event))}
    >
      {busy && <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin" />}
      {children}
    </button>
  )
}

/** A link that looks like a button, for going somewhere rather than doing something. */
export function ButtonLink({ to, variant, inline, children }: ButtonLook & { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={buttonClass({ variant, inline })}>
      {children}
    </Link>
  )
}
