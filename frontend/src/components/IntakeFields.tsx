// Private marks and the desk's photo, which listing an item always needs.
import type { Errors } from '../lib/form.ts'
import { t } from '../lib/i18n/index.ts'
import type { PhotoUpload } from '../lib/photoUpload.ts'
import type { Meta } from '../lib/types.ts'
import { Field } from './Field.tsx'
import { PhotoField } from './PhotoField.tsx'

export function DeskPhotoField({ photo, errors }: { photo: PhotoUpload; errors: Errors }) {
  return <PhotoField photo={photo} required hint={t.desk.intake.photoHint} error={errors.photo} />
}

export function MarksField({ meta, errors }: { meta: Meta; errors: Errors }) {
  return (
    <Field label={t.desk.intake.marks} hint={t.desk.intake.marksHint} error={errors.privateMarks}>
      {(control) => (
        <textarea {...control} name="privateMarks" rows={3} required maxLength={meta.limits.text.detailMax} />
      )}
    </Field>
  )
}
