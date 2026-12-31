import type { Errors } from '../lib/form.ts'
import { campusToday } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import type { LocationKey, Meta } from '../lib/types.ts'
import { Field } from './Field.tsx'

interface Props {
  /** The finder and the desk are asked the same things in different words. */
  words: { where: string; when: string; spot: string; note: string; hint: string }
  places: readonly LocationKey[]
  location?: LocationKey | undefined
  text: Meta['limits']['text']
  errors: Errors
}

/** Where and when something was found, and what else is known about it. */
export function FoundFields({ words, places, location, text, errors }: Props) {
  return (
    <>
      <Field label={words.where} error={errors.location}>
        {(control) => (
          <select {...control} name="location" required defaultValue={location ?? ''}>
            <option value="">{t.report.choosePlace}</option>
            {places.map((key) => (
              <option key={key} value={key}>
                {t.locations[key]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label={words.when} error={errors.date}>
        {(control) => (
          <input {...control} type="date" name="date" required max={campusToday()} defaultValue={campusToday()} />
        )}
      </Field>
      <Field label={words.spot} hint={words.hint} error={errors.exactSpot}>
        {(control) => <input {...control} name="exactSpot" maxLength={text.spotMax} />}
      </Field>
      <Field label={words.note} hint={words.hint} error={errors.description}>
        {(control) => <textarea {...control} name="description" rows={2} maxLength={text.descriptionMax} />}
      </Field>
    </>
  )
}
