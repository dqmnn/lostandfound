import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ActionBar } from '../components/ActionBar.tsx'
import { Button } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { Card } from '../components/Card.tsx'
import { CategorySelect } from '../components/CategorySelect.tsx'
import { Field } from '../components/Field.tsx'
import { FormError } from '../components/FormError.tsx'
import { FoundFields } from '../components/FoundFields.tsx'
import { DeskPhotoField, MarksField } from '../components/IntakeFields.tsx'
import { LeaveDialog } from '../components/LeaveDialog.tsx'
import { MetaGate } from '../components/MetaGate.tsx'
import { EmptyState, Loading } from '../components/States.tsx'
import { api, ApiError } from '../lib/api.ts'
import { deskPhoto } from '../lib/desk.ts'
import { unclear } from '../lib/errors.ts'
import { textOf, useForm } from '../lib/form.ts'
import { t } from '../lib/i18n/index.ts'
import { usePhotoUpload } from '../lib/photoUpload.ts'
import { useRefresh, useUser } from '../lib/queries.ts'
import type { Category, Item, Meta, User } from '../lib/types.ts'
import { useUnsavedWarning } from '../lib/unsaved.ts'
import { useTitle } from '../lib/useTitle.ts'

function WalkInForm({ meta, user }: { meta: Meta; user: User }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const refresh = useRefresh()
  const { errors, failure, busy, submit } = useForm()
  const { blocker, touched, saved } = useUnsavedWarning()
  const photo = usePhotoUpload(meta.limits)
  const admin = user.role === 'admin'
  const [deskId, setDeskId] = useState((admin ? params.get('desk') : user.desk) ?? '')
  const [category, setCategory] = useState<Category | ''>('')
  const [unsure, setUnsure] = useState(false)

  const desk = meta.desks.find((each) => each.id === deskId)
  const places = meta.campuses.find((each) => each.key === desk?.campus)?.locations ?? meta.locations
  const words = t.desk.intake
  if (!admin && !desk) return <EmptyState title={t.desk.noDesk} hint={t.desk.noDeskHint} />

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onChange={touched}
      onSubmit={submit(async (data) => {
        setUnsure(false)
        const photoId = await deskPhoto(photo)
        const body = {
          title: textOf(data, 'title'),
          category,
          desk: deskId,
          location: data.get('location'),
          date: data.get('date'),
          description: textOf(data, 'description'),
          exactSpot: textOf(data, 'exactSpot'),
          privateMarks: textOf(data, 'privateMarks'),
          photoId,
        }
        const item = await api<Item>('/desk/walk-ins', { method: 'POST', body }).catch(async (error: unknown) => {
          if (error instanceof ApiError && error.fields.photoId) photo.forget()
          if (unclear(error)) {
            setUnsure(true)
            await refresh()
          }
          throw error
        })
        saved()
        await refresh()
        await navigate(
          { pathname: `/desk/items/${item.ref}`, search: params.toString() },
          { replace: true, state: { done: 'walkIn' } },
        )
      })}
    >
      <div className="mx-auto grid w-full max-w-md gap-4 px-4 pt-5 pb-6">
        <p>{words.walkInHint}</p>
        <DeskPhotoField photo={photo} errors={errors} />
        <Card title={t.report.aboutItem}>
          <div className="grid gap-4">
            <CategorySelect meta={meta} value={category} onChange={setCategory} error={errors.category} />
            <Field label={words.title} hint={category === 'id_card' ? t.report.idTitleHint : words.titleHint} error={errors.title}>
              {(control) => <input {...control} name="title" required maxLength={meta.limits.text.titleMax} />}
            </Field>
          </div>
        </Card>
        <FoundFields
          words={{ where: words.where, when: words.when, spot: words.spot, note: words.note, hint: words.staffOnly }}
          places={places}
          text={meta.limits.text}
          errors={errors}
          desk={
            admin && (
              <Field label={words.desk} error={errors.desk}>
                {(control) => (
                  <select {...control} name="desk" required value={deskId} onChange={(event) => setDeskId(event.target.value)}>
                    <option value="">{t.report.chooseDesk}</option>
                    {meta.desks.map((each) => (
                      <option key={each.id} value={each.id}>
                        {each.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            )
          }
          marks={<MarksField meta={meta} errors={errors} />}
        />
        <FormError error={failure}>
          {unsure && (
            <p>
              {words.unsureWalkIn}{' '}
              <Link to={`/desk?view=shelf`} className={buttonClass({ variant: 'text' })}>
                {t.desk.views.shelf}
              </Link>
            </p>
          )}
        </FormError>
      </div>
      <ActionBar>
        <div className="mx-auto w-full max-w-md wide:px-4">
          <Button type="submit" busy={busy}>
            {busy ? words.sending : words.walkInSend}
          </Button>
        </div>
      </ActionBar>
      <LeaveDialog blocker={blocker} title={words.leaveTitle} />
    </form>
  )
}

export function WalkInPage() {
  useTitle(t.desk.intake.walkInTitle)
  const user = useUser()
  const [params] = useSearchParams()
  const search = params.toString()

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col wide:max-w-md">
      <MetaGate pane title={t.desk.intake.walkInTitle} back={search ? `/desk?${search}` : '/desk'}>
        {(meta) => (user ? <WalkInForm meta={meta} user={user} /> : <Loading />)}
      </MetaGate>
    </div>
  )
}
