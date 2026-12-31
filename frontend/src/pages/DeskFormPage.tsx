import { useNavigate, useParams } from 'react-router-dom'
import { AdminFrame } from '../components/AdminFrame.tsx'
import { Button, ButtonLink } from '../components/Button.tsx'
import { Card } from '../components/Card.tsx'
import { Checkbox, Field } from '../components/Field.tsx'
import { FormError } from '../components/FormError.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { api } from '../lib/api.ts'
import { FieldError, textOf, useForm } from '../lib/form.ts'
import { formatWeekday } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useMeta, useRefresh } from '../lib/queries.ts'
import type { Desk, Meta } from '../lib/types.ts'

const words = t.admin.desks
const week = [1, 2, 3, 4, 5, 6, 7]

/** A new desk, or a change to `desk`. */
function DeskForm({ meta, desk }: { meta: Meta; desk?: Desk }) {
  const navigate = useNavigate()
  const refresh = useRefresh()
  const { errors, failure, busy, submit } = useForm()
  const { text } = meta.limits
  const hours = desk?.hours ?? { days: [1, 2, 3, 4, 5], open: '08:00', close: '17:00' }
  const campus = meta.campuses.find((each) => each.key === desk?.campus)

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={submit(async (data) => {
        const days = data.getAll('days').map(Number)
        const open = textOf(data, 'open') ?? ''
        const close = textOf(data, 'close') ?? ''
        if (!days.length) throw new FieldError('days', words.daysNeeded)
        if (open >= close) throw new FieldError('close', words.closesLate)
        const body = {
          name: textOf(data, 'name'),
          place: textOf(data, 'place'),
          hours: { days, open, close },
          ...(!desk && { campus: data.get('campus') }),
        }
        // Read again even if no answer came, so that the list shows whether it was saved.
        await api(desk ? `/admin/desks/${desk.id}` : '/admin/desks', { method: desk ? 'PATCH' : 'POST', body }).finally(
          refresh,
        )
        await navigate('/admin/desks', { replace: true })
      })}
    >
      <Card title={words.about}>
        <div className="grid gap-4">
          {desk ? (
            <p className="text-soft">{words.campusFixed(campus?.name ?? desk.campus)}</p>
          ) : (
            <Field label={words.campus} error={errors.campus}>
              {(control) => (
                <select {...control} name="campus" required defaultValue="">
                  <option value="">{words.chooseCampus}</option>
                  {meta.campuses.map((each) => (
                    <option key={each.key} value={each.key}>
                      {each.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
          <Field label={words.name} error={errors.name}>
            {(control) => <input {...control} name="name" required maxLength={text.nameMax} defaultValue={desk?.name} />}
          </Field>
          <Field label={words.place} hint={words.placeHint} error={errors.place}>
            {(control) => <input {...control} name="place" required maxLength={text.spotMax} defaultValue={desk?.place} />}
          </Field>
        </div>
      </Card>
      <Card title={words.hours}>
        <div className="grid gap-4">
          <fieldset>
            <legend className="font-semibold">{words.days}</legend>
            <div className="flex flex-wrap gap-x-5">
              {week.map((day) => (
                <Checkbox
                  key={day}
                  name="days"
                  value={day}
                  defaultChecked={hours.days.includes(day)}
                  label={formatWeekday(day)}
                  aria-invalid={errors.days ? true : undefined}
                  aria-describedby={errors.days ? 'days-error' : undefined}
                />
              ))}
            </div>
            {errors.days && (
              <p id="days-error" className="text-note font-semibold text-red">
                {errors.days}
              </p>
            )}
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Field label={words.opens} error={errors.open}>
              {(control) => <input {...control} type="time" name="open" required defaultValue={hours.open} />}
            </Field>
            <Field label={words.closes} error={errors.close}>
              {(control) => <input {...control} type="time" name="close" required defaultValue={hours.close} />}
            </Field>
          </div>
        </div>
      </Card>
      <FormError error={failure} />
      <Button type="submit" busy={busy}>
        {busy ? words.saving : words.save}
      </Button>
    </form>
  )
}

export function DeskFormPage() {
  const { id } = useParams()
  const meta = useMeta()
  const desk = meta.data?.desks.find((each) => each.id === id)
  const title = id ? words.editTitle(desk?.name ?? '') : words.newTitle

  return (
    <AdminFrame title={title} back="/admin/desks">
      {!meta.data ? (
        meta.error ? (
          <ErrorState error={meta.error} busy={meta.isFetching} onRetry={() => void meta.refetch()} />
        ) : (
          <Loading />
        )
      ) : id && !desk ? (
        <EmptyState
          title={words.gone}
          hint=""
          action={<ButtonLink to="/admin/desks">{t.admin.pages.desks}</ButtonLink>}
        />
      ) : (
        <DeskForm key={id} meta={meta.data} desk={desk} />
      )}
    </AdminFrame>
  )
}
