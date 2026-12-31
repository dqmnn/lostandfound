import { Link } from 'react-router-dom'
import { AdminFrame } from '../components/AdminFrame.tsx'
import { buttonClass } from '../components/buttonClass.ts'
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

function Entry({ entry, meta }: { entry: AuditEntry; meta: Meta | undefined }) {
  const deskName = (id: string | null) => meta?.desks.find((each) => each.id === id)?.name
  const from = deskName(entry.fromDeskId)
  const to = deskName(entry.deskId)
  const lines = [
    entry.actor ? words.by(entry.actor.name) : words.system,
    from && words.from(from),
    to && (from ? words.to(to) : to),
    reasonOf(entry),
  ].filter(Boolean)

  return (
    <li className="border-t border-line py-2.5">
      <h2 className="font-semibold">
        {(words.actions as Record<string, string>)[entry.action] ?? entry.action}
        {entry.ref && (
          <Link to={`/desk/items/${entry.ref}`} className={`${buttonClass({ variant: 'text' })} ml-2 condensed-ref`}>
            {entry.ref}
          </Link>
        )}
      </h2>
      <p className="text-sm text-soft">
        <time dateTime={entry.at}>{formatMoment(entry.at)}</time>
      </p>
      {lines.map((line) => (
        <p key={line} className="text-sm text-soft">
          {line}
        </p>
      ))}
    </li>
  )
}

export function AuditPage() {
  const meta = useMeta()
  const query = usePaged<AuditEntry>('/admin/audit')

  return (
    <AdminFrame title={t.admin.pages.audit}>
      <PagedList query={query}>
        {(rows) =>
          rows.length ? (
            <ul className="border-b border-line">
              {rows.map((entry) => (
                <Entry key={entry.id} entry={entry} meta={meta.data} />
              ))}
            </ul>
          ) : (
            <EmptyState title={words.empty} hint={words.emptyHint} />
          )
        }
      </PagedList>
    </AdminFrame>
  )
}
