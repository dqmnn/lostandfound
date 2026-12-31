import { t } from '../lib/i18n/index.ts'

export interface Step {
  label: string
  detail?: string | undefined
  state: 'done' | 'current' | 'todo'
}

const dots = {
  done: 'border-accent bg-accent',
  current: 'border-accent bg-card ring-3 ring-accent/20',
  todo: 'border-field bg-card',
}
const words = { done: t.item.done, current: t.item.now, todo: t.item.toDo }

export function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol>
      {steps.map(({ label, detail, state }) => (
        <li
          key={label}
          aria-current={state === 'current' ? 'step' : undefined}
          className="relative flex gap-3 pb-4 before:absolute before:top-5 before:bottom-0 before:left-[0.4375rem] before:w-0.5 before:bg-line last:pb-0 last:before:hidden"
        >
          <span aria-hidden className={`mt-1 size-4 shrink-0 rounded-full border-2 ${dots[state]}`} />
          <span className="flex-1">
            <span className="sr-only">{words[state]}: </span>
            <span className={`block ${state === 'todo' ? 'text-soft' : 'font-semibold'}`}>{label}</span>
            {detail && <span className="block text-sm text-soft">{detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}
