import { t } from '../lib/i18n/index.ts'
import type { Category, Meta } from '../lib/types.ts'
import { Field } from './Field.tsx'

interface Props {
  meta: Meta
  value: Category | ''
  onChange: (category: Category) => void
  error?: string | undefined
  hint?: string | undefined
}

export function CategorySelect({ meta, value, onChange, error, hint }: Props) {
  return (
    <Field label={t.browse.category} error={error} hint={hint}>
      {(control) => (
        <select
          {...control}
          name="category"
          required
          value={value}
          onChange={(event) => onChange(event.target.value as Category)}
        >
          <option value="">{t.report.chooseCategory}</option>
          {meta.categories.map(({ key }) => (
            <option key={key} value={key}>
              {t.categories[key]}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
