import { useId, type ComponentProps, type ReactNode } from 'react'

export interface ControlProps {
  id: string
  className: 'control'
  'aria-describedby': string | undefined
  'aria-invalid': true | undefined
}

interface Props {
  label: string
  hint?: string | undefined
  /** What went wrong and what to do. */
  error?: string | undefined
  /** Draws the input, textarea or select, spreading the props it is given. */
  children: (control: ControlProps) => ReactNode
}

export function Field({ label, hint, error, children }: Props) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mb-1.5 text-note text-soft">
          {hint}
        </p>
      )}
      {children({
        id,
        className: 'control',
        'aria-describedby': [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {error && (
        <p id={errorId} className="mt-1.5 text-note font-semibold text-red">
          {error}
        </p>
      )}
    </div>
  )
}

type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'className'> & { label: string; hint?: string }

export function Checkbox({ label, hint, ...rest }: CheckboxProps) {
  const id = useId()
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 py-2.5 has-disabled:cursor-default has-disabled:text-soft">
        <input {...rest} type="checkbox" aria-describedby={hint ? id : rest['aria-describedby']} className="size-6 shrink-0 accent-accent" />
        <span>{label}</span>
      </label>
      {hint && (
        <p id={id} className="-mt-2 ml-8.5 text-note text-soft">
          {hint}
        </p>
      )}
    </div>
  )
}
