import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ActionBar } from '../components/ActionBar.tsx'
import { Button } from '../components/Button.tsx'
import { CategorySelect } from '../components/CategorySelect.tsx'
import { FormError } from '../components/FormError.tsx'
import { LeaveDialog } from '../components/LeaveDialog.tsx'
import { LostFields } from '../components/LostFields.tsx'
import { MetaGate } from '../components/MetaGate.tsx'
import { ErrorState, Loading } from '../components/States.tsx'
import { api, ApiError } from '../lib/api.ts'
import { useForm } from '../lib/form.ts'
import { t } from '../lib/i18n/index.ts'
import { readLost } from '../lib/lostReport.ts'
import { photoUrl, usePhoto } from '../lib/photo.ts'
import { usePhotoUpload } from '../lib/photoUpload.ts'
import { useItem, useRefresh } from '../lib/queries.ts'
import type { Category, Item, Meta } from '../lib/types.ts'
import { useUnsavedWarning } from '../lib/unsaved.ts'
import { useTitle } from '../lib/useTitle.ts'

/** A new report, or changes to `report`. */
function LostForm({ meta, report }: { meta: Meta; report: Item | null }) {
  const navigate = useNavigate()
  const refresh = useRefresh()
  const { errors, failure, busy, submit } = useForm()
  const { blocker, touched, saved } = useUnsavedWarning()
  const photo = usePhotoUpload(meta.limits)
  const [category, setCategory] = useState<Category | ''>(report?.category ?? '')
  // A lost report's photo stops being public once a claim uses it, so the owner fetches it.
  const current = usePhoto(report?.photo ?? null, report?.category === 'id_card')

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onChange={touched}
      onSubmit={submit(async (data) => {
        const photoId = await photo.upload()
        const body = { ...readLost(data), category, photoId }
        const path = report ? `/items/${report.ref}` : '/items/lost'
        const item = await api<Item>(path, { method: report ? 'PATCH' : 'POST', body }).catch((error: unknown) => {
          if (error instanceof ApiError && error.fields.photoId) photo.forget()
          throw error
        })
        saved()
        await refresh()
        await navigate(`/items/${item.ref}`, { replace: true, state: { saved: true } })
      })}
    >
      <div className="mx-auto grid w-full max-w-md gap-4 px-4 pt-5 pb-6">
        <LostFields
          meta={meta}
          category={category || 'other'}
          values={report ? { ...report, title: report.title ?? '', details: report.details } : {}}
          errors={errors}
          photo={photo}
          currentPhoto={report?.photo ? (current ?? photoUrl(report.photo)) : null}
        >
          <CategorySelect meta={meta} value={category} onChange={setCategory} error={errors.category} />
        </LostFields>
        <FormError error={failure} />
      </div>
      <ActionBar>
        <div className="mx-auto w-full max-w-md wide:px-4">
          <Button type="submit" busy={busy}>
            {busy ? t.report.sending : report ? t.report.save : t.report.send}
          </Button>
        </div>
      </ActionBar>
      <LeaveDialog blocker={blocker} />
    </form>
  )
}

export function ReportLostPage() {
  useTitle(t.browse.reportLost)
  return (
    <MetaGate title={t.browse.reportLost} back="/report">
      {(meta) => <LostForm meta={meta} report={null} />}
    </MetaGate>
  )
}

export function EditReportPage() {
  useTitle(t.report.edit)
  const { ref = '' } = useParams()
  const item = useItem(ref)
  // Kept from the first answer, so that a refetch never replaces what is being typed.
  const [first, setFirst] = useState<Item | null>(null)
  if (!first && item.data && item.isFetchedAfterMount) setFirst(item.data)

  const editable = first?.view === 'owner' && first.type === 'lost' && first.status === 'searching'
  if (first && !editable) return <Navigate to={`/items/${ref}`} replace />

  return (
    <MetaGate title={t.report.edit} back={`/items/${ref}`}>
      {(meta) =>
        first ? (
          <LostForm meta={meta} report={first} />
        ) : item.isError ? (
          <ErrorState error={item.error} busy={item.isFetching} onRetry={() => void item.refetch()} />
        ) : (
          <Loading />
        )
      }
    </MetaGate>
  )
}
