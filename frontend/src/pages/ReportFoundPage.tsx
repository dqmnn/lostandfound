import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ActionBar } from '../components/ActionBar.tsx'
import { Button } from '../components/Button.tsx'
import { CategorySelect } from '../components/CategorySelect.tsx'
import { Field } from '../components/Field.tsx'
import { FormError } from '../components/FormError.tsx'
import { LeaveDialog } from '../components/LeaveDialog.tsx'
import { MetaGate } from '../components/MetaGate.tsx'
import { PhotoField } from '../components/PhotoField.tsx'
import { Loading } from '../components/States.tsx'
import { api, ApiError } from '../lib/api.ts'
import { textOf, useForm } from '../lib/form.ts'
import { campusToday, formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { usePhotoUpload } from '../lib/photoUpload.ts'
import { useItem, useRefresh } from '../lib/queries.ts'
import type { Category, Item, Meta } from '../lib/types.ts'
import { useUnsavedWarning } from '../lib/unsaved.ts'
import { useTitle } from '../lib/useTitle.ts'

/** `lost` is the public report this answers, if it came from one. */
function FoundForm({ meta, lost }: { meta: Meta; lost: Item | null }) {
  const navigate = useNavigate()
  const refresh = useRefresh()
  const { errors, failure, busy, submit } = useForm()
  const { blocker, touched, saved } = useUnsavedWarning()
  const photo = usePhotoUpload(meta.limits)
  const nearby = meta.desks.find((desk) => desk.campus === lost?.campus)
  const [deskId, setDeskId] = useState(nearby?.id ?? '')
  const [category, setCategory] = useState<Category | ''>(lost?.category ?? '')

  const campus = meta.campuses.find((each) => each.key === meta.desks.find((desk) => desk.id === deskId)?.campus)
  const places = campus?.locations ?? meta.locations
  const rule = meta.categories.find((each) => each.key === category)
  const { text } = meta.limits
  const idCard = category === 'id_card'

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onChange={touched}
      onSubmit={submit(async (data) => {
        const photoId = await photo.upload()
        const body = {
          title: textOf(data, 'title'),
          category,
          desk: deskId,
          location: data.get('location'),
          date: data.get('date'),
          description: textOf(data, 'description'),
          exactSpot: textOf(data, 'exactSpot'),
          photoId,
        }
        const item = await api<Item>('/items/found', { method: 'POST', body }).catch((error: unknown) => {
          if (error instanceof ApiError && error.fields.photoId) photo.forget()
          throw error
        })
        saved()
        await refresh()
        await navigate(`/items/${item.ref}/slip`, { replace: true })
      })}
    >
      <div className="mx-auto grid w-full max-w-md gap-4 px-4 pt-1 pb-6">
        {lost && <p className="rounded-md bg-wash p-3">{t.report.filledFrom(lost.ref)}</p>}
        <CategorySelect meta={meta} value={category} onChange={setCategory} error={errors.category} />
        {rule && (
          <p className="-mt-2 text-note text-soft">
            {t.report.finderTerms(formatKes(rule.minReward), meta.finderSharePercent)}
            {meta.demo && ` ${t.item.demoMoney}`}
          </p>
        )}
        <Field label={t.report.title} hint={idCard ? t.report.idTitleHint : t.report.titleHint} error={errors.title}>
          {(control) => (
            <input {...control} name="title" required maxLength={text.titleMax} defaultValue={lost?.title ?? ''} />
          )}
        </Field>
        <Field label={t.report.desk} hint={t.report.deskHint} error={errors.desk}>
          {(control) => (
            <select {...control} name="desk" required value={deskId} onChange={(event) => setDeskId(event.target.value)}>
              <option value="">{t.report.chooseDesk}</option>
              {meta.desks.map((desk) => (
                <option key={desk.id} value={desk.id}>
                  {desk.name}, {meta.campuses.find((each) => each.key === desk.campus)?.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.report.foundWhere} error={errors.location}>
          {(control) => (
            <select {...control} name="location" required defaultValue={lost?.location ?? ''}>
              <option value="">{t.report.choosePlace}</option>
              {places.map((key) => (
                <option key={key} value={key}>
                  {t.locations[key]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.report.foundWhen} error={errors.date}>
          {(control) => (
            <input {...control} type="date" name="date" required max={campusToday()} defaultValue={campusToday()} />
          )}
        </Field>
        <Field label={t.report.exactSpot} hint={t.report.privateHint} error={errors.exactSpot}>
          {(control) => <input {...control} name="exactSpot" maxLength={text.spotMax} />}
        </Field>
        <Field label={t.report.foundDescription} hint={t.report.privateHint} error={errors.description}>
          {(control) => <textarea {...control} name="description" rows={2} maxLength={text.descriptionMax} />}
        </Field>
        <PhotoField photo={photo} hint={idCard ? t.photo.idCard : t.photo.foundHint} error={errors.photo} />
        <FormError error={failure} />
      </div>
      <ActionBar>
        <div className="mx-auto w-full max-w-md wide:px-4">
          <Button type="submit" busy={busy}>
            {busy ? t.report.sending : t.report.send}
          </Button>
        </div>
      </ActionBar>
      <LeaveDialog blocker={blocker} />
    </form>
  )
}

export function ReportFoundPage() {
  useTitle(t.browse.reportFound)
  const ref = useSearchParams()[0].get('lost')
  const lost = useItem(ref ?? '', ref !== null)
  // The boxes take what the lost report says once, so they wait for it.
  const waiting = ref !== null && lost.isPending
  const source = lost.data?.type === 'lost' ? lost.data : null

  return (
    <MetaGate title={t.browse.reportFound} back="/report">
      {(meta) => (waiting ? <Loading /> : <FoundForm key={ref} meta={meta} lost={source} />)}
    </MetaGate>
  )
}
