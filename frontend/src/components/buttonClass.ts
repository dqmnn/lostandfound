export interface ButtonLook {
  /** `text` looks like a link. */
  variant?: 'solid' | 'line' | 'danger' | 'text'
  /** As wide as its words rather than the whole column. */
  inline?: boolean
}

const variants = {
  solid: 'bg-accent text-card hover:bg-accent-deep',
  line: 'bg-accent-soft text-accent hover:bg-accent-soft-deep',
  danger: 'bg-card text-red shadow-[inset_0_0_0_1px_currentColor] hover:bg-wash',
  text: 'text-accent hover:text-accent-deep',
}

const shared =
  'press inline-flex cursor-pointer items-center justify-center gap-2 text-center rounded-md disabled:cursor-default ' +
  'disabled:bg-wash disabled:text-soft disabled:shadow-none aria-busy:cursor-progress'

export function buttonClass({ variant = 'solid', inline = false }: ButtonLook) {
  const size =
    variant === 'text' ? 'min-h-11 min-w-11 font-semibold' : 'min-h-13 px-4 py-2 font-semibold text-button'
  return [shared, size, variants[variant], inline || variant === 'text' ? '' : 'w-full'].join(' ')
}
