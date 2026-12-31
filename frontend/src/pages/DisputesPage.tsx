import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminFrame } from '../components/AdminFrame.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { PersonLines } from '../components/DeskRecord.tsx'
import { DeskNotice, type Notice } from '../components/DeskNotice.tsx'
import { PagedList } from '../components/PagedList.tsx'
import { ReasonAction } from '../components/ReasonAction.tsx'
import { EmptyState } from '../components/States.tsx'
import { api } from '../lib/api.ts'
import { overtakenMessage } from '../lib/errors.ts'
import { formatAgo, formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useMeta, usePaged } from '../lib/queries.ts'
import type { DisputeRow, Meta } from '../lib/types.ts'

const words = t.admin.disputes

function Dispute({ row, meta, onNotice }: { row: DisputeRow; meta: Meta; onNotice: (notice: Notice) => void }) {
  const desk = meta.desks.find((each) => each.id === row.desk)?.name

  const resolve = (resolution: 'refund' | 'dismiss') => async (note: string) => {
    await api(`/admin/disputes/${row.claimId}/resolve`, { method: 'POST', body: { resolution, note } })
    onNotice({ text: resolution === 'refund' ? words.refunded(row.ref) : words.dismissed(row.ref) })
  }
  const shared = {
    keep: words.keep,
    label: words.note,
    maxLength: meta.limits.text.reasonMax,
    onOvertaken: (error: unknown) => onNotice({ text: overtakenMessage(error), problem: true }),
  }

  return (
    <li className="rounded-lg bg-card p-4 shadow-card">
      <h2 className="text-heading font-semibold">
        <span>{row.ref}</span>, {words.amount(formatKes(row.amount))}
      </h2>
      <p className="text-sm text-soft">{[words.opened(formatAgo(row.openedAt)), desk].filter(Boolean).join(', ')}</p>
      {row.claimant && (
        <div className="mt-2 font-semibold">
          <PersonLines person={row.claimant} />
        </div>
      )}
      <p className="mt-3 border-t border-line pt-3 text-sm text-soft">{words.said}</p>
      <p className="whitespace-pre-line">{row.reason}</p>
      <Link to={`/desk/items/${row.ref}`} className={buttonClass({ variant: 'text' })}>
        {words.seeItem(row.ref)}
      </Link>
      <div className="mt-2 grid gap-2.5 mid:grid-cols-2">
        <ReasonAction
          {...shared}
          action={words.refund}
          title={words.refundTitle(row.ref)}
          perform={resolve('refund')}
        >
          <p>{words.refundText(formatKes(row.amount))}</p>
        </ReasonAction>
        <ReasonAction
          {...shared}
          action={words.dismiss}
          variant="line"
          title={words.dismissTitle(row.ref)}
          perform={resolve('dismiss')}
        >
          <p>{words.dismissText}</p>
        </ReasonAction>
      </div>
    </li>
  )
}

export function DisputesPage() {
  const meta = useMeta()
  const query = usePaged<DisputeRow>('/admin/disputes')
  const [notice, setNotice] = useState<Notice | null>(null)

  return (
    <AdminFrame title={t.admin.pages.disputes}>
      <DeskNotice notice={notice} />
      <PagedList query={query}>
        {(rows) =>
          !rows.length ? (
            <EmptyState title={words.empty} hint={words.emptyHint} />
          ) : (
            meta.data && (
              <ul className="mt-3 grid gap-3 first:mt-0">
                {rows.map((row) => (
                  <Dispute key={row.claimId} row={row} meta={meta.data} onNotice={setNotice} />
                ))}
              </ul>
            )
          )
        }
      </PagedList>
    </AdminFrame>
  )
}
