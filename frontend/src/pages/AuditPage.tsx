import { Link } from 'react-router-dom'
import { AdminFrame } from '../components/AdminFrame.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { DataList, type Row } from '../components/DataList.tsx'
import { PagedList } from '../components/PagedList.tsx'
import { EmptyState } from '../components/States.tsx'
import { formatMoment } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { useMeta, usePaged } from '../lib/queries.ts'
import type { AuditEntry, Meta, Role } from '../lib/types.ts'

const words = t.admin.audit

/** The reason as written by a person; the two the system writes itself are put into words. */
function reasonOf({ action, reason }: AuditEntry) {
  if (!reason) return null
  if (action === 'reward_waived') {
    return (t.desk.claim.waiveReasons as Record<string, string>)[reason] ?? reason
  }
  const change = action === 'user_updated' ? /^role: (user|staff|admin), banned: (true|false)$/.exec(reason) : null
  return change ? words.userChange(t.account.roles[change[1] as Role], change[2] === 'true') : reason
}

function rowOf(entry: AuditEntry, meta: Meta | undefined): Row {
  const deskName = (id: string | null) => meta?.desks.find((each) => each.id === id)?.name
  const from = deskName(entry.fromDeskId)
  const to = deskName(entry.deskId)
  const lines = [from && words.from(from), to && (from ? words.to(to) : to), reasonOf(entry)].filter(Boolean)

  return {
    key: entry.id,
    title: (words.actions as Record<string, string>)[entry.action] ?? entry.action,
    detail: (
      <>
        <p>
          {entry.actor ? words.by(entry.actor.name) : words.system},{' '}
          <time dateTime={entry.at}>{formatMoment(entry.at)}</time>
        </p>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </>
    ),
    action: entry.ref && (
      <Link to={`/desk/items/${entry.ref}`} className={buttonClass({ variant: 'text' })}>
        {entry.ref}
      </Link>
    ),
  }
}

export function AuditPage() {
  const meta = useMeta()
  const query = usePaged<AuditEntry>('/admin/audit')

  return (
    <AdminFrame title={t.admin.pages.audit}>
      <PagedList query={query}>
        {(rows) =>
          rows.length ? (
            <DataList label={t.admin.pages.audit} heading="h2" rows={rows.map((entry) => rowOf(entry, meta.data))} />
          ) : (
            <EmptyState title={words.empty} hint={words.emptyHint} />
          )
        }
      </PagedList>
    </AdminFrame>
  )
}
