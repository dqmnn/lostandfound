import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ActionBar } from '../components/ActionBar.tsx'
import { Button, ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { Card, Facts } from '../components/Card.tsx'
import { Checkbox, Field } from '../components/Field.tsx'
import { FormError } from '../components/FormError.tsx'
import { LeaveDialog } from '../components/LeaveDialog.tsx'
import { LostFields } from '../components/LostFields.tsx'
import { MetaGate } from '../components/MetaGate.tsx'
import { RowPhoto } from '../components/RowPhoto.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { api, ApiError } from '../lib/api.ts'
import { claimOn } from '../lib/claimView.ts'
import { textOf, useForm } from '../lib/form.ts'
import { formatDay, formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { readLost } from '../lib/lostReport.ts'
import { usePhotoUpload } from '../lib/photoUpload.ts'
import { useItem, useMyClaims, useMyItems, useRefresh, type MyItem } from '../lib/queries.ts'
import type { Claim, Item, Meta, WaiverReason } from '../lib/types.ts'
import { useUnsavedWarning } from '../lib/unsaved.ts'
import { useTitle } from '../lib/useTitle.ts'

/** What an existing report says, so that the person knows what staff will compare. */
function ReportSummary({ report }: { report: MyItem }) {
  const facts = [
    { term: t.report.lostWhen, value: `${formatDay(report.date)}, ${t.locations[report.location]}` },
    { term: t.report.reward, value: formatKes(report.reward ?? 0) },
    { term: t.report.marks, value: report.details?.marks ?? '' },
    { term: t.report.contents, value: report.details?.contents ?? '' },
    { term: t.report.lastSpot, value: report.details?.lastSpot ?? '' },
  ]
  return (
    <div className="mt-4">
      <Facts stacked facts={facts.filter(({ value }) => value)} />
      <div className="mt-3">
        <Link to={`/items/${report.ref}/edit`} className={buttonClass({ variant: 'text' })}>
          {t.claim.editReport}
        </Link>
      </div>
    </div>
  )
}

function ClaimForm({ meta, item, reports }: { meta: Meta; item: Item; reports: MyItem[] }) {
  const navigate = useNavigate()
  const refresh = useRefresh()
  const { errors, failure, busy, submit } = useForm()
  const { blocker, touched, saved } = useUnsavedWarning()
  const photo = usePhotoUpload(meta.limits)
  const [lostRef, setLostRef] = useState(reports[0]?.ref ?? '')
  const [waive, setWaive] = useState(false)
  const chosen = reports.find((report) => report.ref === lostRef)
  const desk = meta.desks.find((each) => each.id === item.desk)?.name ?? t.claim.theDesk
  const reasons: WaiverReason[] = item.category === 'id_card' ? ['id_card', 'hardship'] : ['hardship']
  const amount = chosen?.reward

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onChange={touched}
      onSubmit={submit(async (data) => {
        const waiver = waive
          ? { reason: data.get('waiver.reason'), note: textOf(data, 'waiver.note') }
          : undefined
        const photoId = chosen ? undefined : await photo.upload()
        const body = chosen
          ? { lostRef: chosen.ref, waiver }
          : { lostReport: { ...readLost(data), photoId }, waiver }
        try {
          const claim = await api<Claim>(`/items/${item.ref}/claims`, { method: 'POST', body })
          saved()
          await refresh()
          await navigate(`/claims/${claim.id}`, { replace: true })
        } catch (error) {
          if (error instanceof ApiError && error.fields.photoId) photo.forget()
          // The person has claimed it after all, as from another tab: this finds that claim.
          if (error instanceof ApiError && error.code === 'ALREADY_CLAIMED') {
            saved()
            await refresh()
          }
          throw error
        }
      })}
    >
      <div className="mx-auto grid w-full max-w-md gap-4 px-4 pt-5 pb-6">
        <Card>
          <div className="flex items-center gap-3">
            <div className="shrink-0">
              <RowPhoto item={item} />
            </div>
            <div>
              <p className="font-semibold">{item.title ?? t.item.idCardTitle('found')}</p>
              <p className="text-sm text-soft">{item.ref}</p>
            </div>
          </div>
          <p className="mt-3">{t.claim.intro(desk)}</p>
        </Card>
        {reports.length > 0 && (
          <Card>
            <Field label={t.claim.yourReport}>
              {(control) => (
                <select {...control} value={lostRef} onChange={(event) => setLostRef(event.target.value)}>
                  {reports.map((report) => (
                    <option key={report.ref} value={report.ref}>
                      {report.ref}: {report.title}
                    </option>
                  ))}
                  <option value="">{t.claim.writeNew}</option>
                </select>
              )}
            </Field>
            {chosen && <ReportSummary report={chosen} />}
          </Card>
        )}
        {!chosen && (
          <fieldset className="grid gap-4">
            <legend className="mb-1 text-heading font-semibold">{t.claim.newReport}</legend>
            <p className="text-note text-soft">{t.claim.newReportHint}</p>
            <LostFields
              meta={meta}
              category={item.category}
              values={{ title: item.title ?? t.item.idCardTitle('found'), campus: item.campus }}
              errors={errors}
              photo={photo}
              photoHint={t.photo.claimHint}
            />
          </fieldset>
        )}
        <Card>
          <p>
            {item.walkIn
              ? t.claim.costWalkIn
              : amount
                ? t.claim.cost(formatKes(amount))
                : t.claim.costOwn}
            {meta.demo && ` ${t.item.demoMoney}`}
          </p>
          <Checkbox label={t.claim.waive} hint={t.claim.waiveHint} checked={waive} onChange={(event) => setWaive(event.target.checked)} />
          {waive && (
            <div className="mt-4 grid gap-4">
              <fieldset>
                <legend className="font-semibold">{t.claim.why}</legend>
                {reasons.map((reason, index) => (
                  <label key={reason} className="flex min-h-11 cursor-pointer items-center gap-2.5">
                    <input
                      type="radio"
                      name="waiver.reason"
                      value={reason}
                      defaultChecked={index === 0}
                      className="size-6 shrink-0 accent-accent"
                    />
                    <span>{t.claim.reasons[reason]}</span>
                  </label>
                ))}
              </fieldset>
              <Field label={t.claim.waiveNote} error={errors['waiver.note']}>
                {(control) => (
                  <textarea {...control} name="waiver.note" rows={2} maxLength={meta.limits.text.reasonMax} />
                )}
              </Field>
            </div>
          )}
        </Card>
        <FormError error={failure}>
          {failure instanceof ApiError && failure.code === 'CLAIM_LIMIT' && (
            <ButtonLink to="/mine" variant="text">
              {t.claim.seeMine}
            </ButtonLink>
          )}
        </FormError>
      </div>
      <ActionBar note={t.claim.once}>
        <div className="mx-auto w-full max-w-md wide:px-4">
          <Button type="submit" busy={busy}>
            {busy ? t.report.sending : t.claim.send}
          </Button>
        </div>
      </ActionBar>
      <LeaveDialog blocker={blocker} />
    </form>
  )
}

interface Ready {
  item: Item
  reports: MyItem[]
}

function Claiming({ meta, itemRef }: { meta: Meta; itemRef: string }) {
  const item = useItem(itemRef)
  const claims = useMyClaims()
  const mine = useMyItems()
  // Kept from the first answer, so that a refetch never takes away what is being typed.
  const [ready, setReady] = useState<Ready | null>(null)

  const claimed = claimOn(claims.data, itemRef)
  if (claimed) return <Navigate to={`/claims/${claimed.id}`} replace />

  const refused = (title: string) => (
    <EmptyState title={title} hint={t.claim.browseHint} action={<ButtonLink to="/">{t.item.browseInstead}</ButtonLink>} />
  )
  if (!ready) {
    if (item.error instanceof ApiError && item.error.code === 'NOT_FOUND') return refused(t.errors.ITEM_NOT_AVAILABLE)
    const error = item.error ?? claims.error ?? mine.error
    if (error) {
      return (
        <ErrorState
          error={error}
          onRetry={() => void Promise.all([item.refetch(), claims.refetch(), mine.refetch()])}
        />
      )
    }
    if (!item.data || !claims.data || !mine.data || !item.isFetchedAfterMount) return <Loading />
    const { type, status, view, category } = item.data
    if (type === 'found' && view === 'owner') return refused(t.errors.CANNOT_CLAIM_OWN)
    if (type !== 'found' || status !== 'at_desk') return refused(t.errors.ITEM_NOT_AVAILABLE)
    const reports = mine.data.filter(
      (each) => each.type === 'lost' && each.status === 'searching' && each.category === category,
    )
    setReady({ item: item.data, reports })
    return <Loading />
  }
  return <ClaimForm meta={meta} item={ready.item} reports={ready.reports} />
}

export function ClaimFormPage() {
  const { ref = '' } = useParams()
  useTitle(t.claim.title(ref))
  return (
    <MetaGate title={t.claim.title(ref)} back={`/items/${ref}`}>
      {(meta) => <Claiming key={ref} meta={meta} itemRef={ref} />}
    </MetaGate>
  )
}
