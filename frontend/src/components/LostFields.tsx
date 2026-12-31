import { useState, type ReactNode } from 'react'
import type { Errors } from '../lib/form.ts'
import { campusToday, formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import type { LostValues } from '../lib/lostReport.ts'
import type { PhotoUpload } from '../lib/photoUpload.ts'
import type { Category, Meta } from '../lib/types.ts'
import { Card } from './Card.tsx'
import { Field } from './Field.tsx'
import { PhotoField } from './PhotoField.tsx'

interface Props {
  meta: Meta
  category: Category
  values: LostValues
  errors: Errors
  photo: PhotoUpload
  currentPhoto?: string | null
  /** Who sees the photo, where it is not the usual. */
  photoHint?: string
  /** Goes under the title, for the category. */
  children?: ReactNode
}

export function LostFields({ meta, category, values, errors, photo, currentPhoto = null, photoHint, children }: Props) {
  const { text, maxReward } = meta.limits
  const [campus, setCampus] = useState(values.campus ?? meta.campuses[0]!.key)
  const places = meta.campuses.find((each) => each.key === campus)?.locations ?? meta.locations
  const minimum = meta.categories.find((each) => each.key === category)!.minReward
  const idCard = category === 'id_card'

  return (
    <>
      <PhotoField
        photo={photo}
        hint={idCard ? t.photo.idCard : (photoHint ?? t.photo.lostHint)}
        error={errors.photo}
        current={currentPhoto}
      />
      <Card title={t.report.aboutItem}>
        <div className="grid gap-4">
          <Field label={t.report.title} hint={idCard ? t.report.idTitleHint : t.report.titleHint} error={errors.title}>
            {(control) => (
              <input {...control} name="title" required maxLength={text.titleMax} defaultValue={values.title} />
            )}
          </Field>
          {children}
          <Field label={t.report.publicDescription} hint={t.report.publicHint} error={errors.description}>
            {(control) => (
              <textarea
                {...control}
                name="description"
                rows={2}
                maxLength={text.descriptionMax}
                defaultValue={values.description ?? ''}
              />
            )}
          </Field>
          <Field
            label={t.report.reward}
            hint={`${t.report.rewardHint(formatKes(minimum))}${meta.demo ? ` ${t.item.demoMoney}` : ''}`}
            error={errors.reward}
          >
            {(control) => (
              <input
                {...control}
                type="number"
                name="reward"
                inputMode="numeric"
                required
                min={minimum}
                max={maxReward}
                step={1}
                defaultValue={values.reward ?? ''}
              />
            )}
          </Field>
        </div>
      </Card>
      <Card title={t.report.whereWhen}>
        <div className="grid gap-4">
          <Field label={t.report.campus} error={errors.campus}>
            {(control) => (
              <select {...control} name="campus" value={campus} onChange={(event) => setCampus(event.target.value)}>
                {meta.campuses.map(({ key, name }) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t.report.lostWhere} error={errors.location}>
            {(control) => (
              <select {...control} name="location" required defaultValue={values.location ?? ''}>
                <option value="">{t.report.choosePlace}</option>
                {places.map((key) => (
                  <option key={key} value={key}>
                    {t.locations[key]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t.report.lostWhen} error={errors.date}>
            {(control) => (
              <input {...control} type="date" name="date" required max={campusToday()} defaultValue={values.date} />
            )}
          </Field>
        </div>
      </Card>
      <Card title={t.report.privateDetails}>
        <div className="grid gap-4">
          <Field label={t.report.marks} hint={t.report.privateHint} error={errors['details.marks']}>
            {(control) => (
              <textarea
                {...control}
                name="details.marks"
                rows={2}
                required
                maxLength={text.detailMax}
                defaultValue={values.details?.marks}
              />
            )}
          </Field>
          <Field label={t.report.contents} hint={t.report.privateHint} error={errors['details.contents']}>
            {(control) => (
              <textarea
                {...control}
                name="details.contents"
                rows={2}
                maxLength={text.detailMax}
                defaultValue={values.details?.contents}
              />
            )}
          </Field>
          <Field label={t.report.lastSpot} hint={t.report.privateHint} error={errors['details.lastSpot']}>
            {(control) => (
              <input
                {...control}
                name="details.lastSpot"
                maxLength={text.spotMax}
                defaultValue={values.details?.lastSpot}
              />
            )}
          </Field>
        </div>
      </Card>
    </>
  )
}
