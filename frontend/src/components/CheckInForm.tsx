import { useLocation, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../lib/api.ts'
import { deskPhoto } from '../lib/desk.ts'
import { unclear } from '../lib/errors.ts'
import { textOf, useForm } from '../lib/form.ts'
import { t } from '../lib/i18n/index.ts'
import { usePhotoUpload } from '../lib/photoUpload.ts'
import { useRefresh } from '../lib/queries.ts'
import type { Meta } from '../lib/types.ts'
import { useUnsavedWarning } from '../lib/unsaved.ts'
import { ActionBar } from './ActionBar.tsx'
import { Button } from './Button.tsx'
import { Card } from './Card.tsx'
import { FormError } from './FormError.tsx'
import { DeskPhotoField, MarksField } from './IntakeFields.tsx'
import { LeaveDialog } from './LeaveDialog.tsx'

interface Props {
  refNo: string
  meta: Meta
  /** Says, above the form or whatever replaces it, what is not known. */
  onUnsure: (message: string) => void
}

export function CheckInForm({ refNo, meta, onUnsure }: Props) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const refresh = useRefresh()
  const { errors, failure, busy, submit } = useForm()
  const { blocker, touched, saved } = useUnsavedWarning()
  const photo = usePhotoUpload(meta.limits)

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onChange={touched}
      onSubmit={submit(async (data) => {
        const photoId = await deskPhoto(photo)
        try {
          const body = { privateMarks: textOf(data, 'privateMarks'), photoId }
          await api(`/desk/items/${refNo}/check-in`, { method: 'POST', body })
        } catch (error) {
          if (error instanceof ApiError && error.fields.photoId) photo.forget()
          if (unclear(error)) {
            onUnsure(t.desk.intake.unsureCheckIn)
            await refresh()
          } else if (error instanceof ApiError && error.status === 409) {
            await refresh()
          }
          throw error
        }
        saved()
        await navigate(`${pathname}${search}`, { replace: true, state: { done: 'checkedIn' } })
        await refresh()
      })}
    >
      <div className="grid gap-4 px-4 pt-6 pb-6">
        <h2 className="text-heading font-bold">{t.desk.intake.heading}</h2>
        <DeskPhotoField photo={photo} errors={errors} />
        <Card title={t.report.privateDetails}>
          <MarksField meta={meta} errors={errors} />
        </Card>
        <FormError error={failure} />
      </div>
      <ActionBar>
        <div className="wide:px-4">
          <Button type="submit" busy={busy}>
            {busy ? t.desk.intake.sending : t.desk.intake.send}
          </Button>
        </div>
      </ActionBar>
      <LeaveDialog blocker={blocker} title={t.desk.intake.leaveTitle} />
    </form>
  )
}
