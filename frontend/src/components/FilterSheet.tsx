import { noNarrowing, type Narrowing } from '../lib/browse.ts'
import { t } from '../lib/i18n/index.ts'
import { categories, type LocationKey } from '../lib/types.ts'
import { Button } from './Button.tsx'
import { Field } from './Field.tsx'
import { Sheet } from './Sheet.tsx'


interface Props {
  open: boolean
  onClose: () => void
  current: Narrowing
  /** The places on the chosen campus. */
  locations: readonly LocationKey[]
  onApply: (chosen: Narrowing) => void
}

export function FilterSheet({ open, onClose, current, locations, onApply }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={t.browse.filters}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const value = (name: string) => (form.get(name) as string | null) ?? ''
          onApply({ category: value('category'), location: value('location'), from: value('from'), to: value('to') })
        }}
      >
        <Field label={t.browse.category}>
          {(control) => (
            <select {...control} name="category" defaultValue={current.category}>
              <option value="">{t.browse.anyCategory}</option>
              {categories.map((key) => (
                <option key={key} value={key}>
                  {t.categories[key]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.browse.location}>
          {(control) => (
            <select {...control} name="location" defaultValue={current.location}>
              <option value="">{t.browse.anyLocation}</option>
              {locations.map((key) => (
                <option key={key} value={key}>
                  {t.locations[key]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.browse.from}>
          {(control) => <input {...control} type="date" name="from" defaultValue={current.from} />}
        </Field>
        <Field label={t.browse.to}>
          {(control) => <input {...control} type="date" name="to" defaultValue={current.to} />}
        </Field>
        <Button type="submit">{t.browse.apply}</Button>
        <Button variant="text" onClick={() => onApply(noNarrowing)}>
          {t.browse.clear}
        </Button>
      </form>
    </Sheet>
  )
}
