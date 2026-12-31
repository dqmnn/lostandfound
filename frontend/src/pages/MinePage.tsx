import { Link } from 'react-router-dom'
import { AccountButton } from '../components/AccountButton.tsx'
import { ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { DataList } from '../components/DataList.tsx'
import { NoticeLink } from '../components/NoticeLink.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { formatKes } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { earnings, sortMine, type Entry } from '../lib/mine.ts'
import { useMeta, useMyClaims, useMyItems, useMyMatches } from '../lib/queries.ts'
import { useTitle } from '../lib/useTitle.ts'

function Section({ title, entries, note }: { title: string; entries: Entry[]; note?: string | undefined }) {
  if (!entries.length) return null
  return (
    <section>
      <h2 className="mt-6 mb-2 text-heading font-bold">{title}</h2>
      {note && <p className="mb-2">{note}</p>}
      <DataList
        label={title}
        rows={entries.map(({ key, ref, title: name, detail, to, action }) => ({
          key,
          reference: ref,
          title: name,
          detail: detail.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          )),
          action: (
            <Link to={to} className={buttonClass({ variant: 'text' })}>
              {action} <span className="sr-only">{ref}</span>
            </Link>
          ),
        }))}
      />
    </section>
  )
}

function Lists() {
  const meta = useMeta()
  const claims = useMyClaims()
  const items = useMyItems()
  const matches = useMyMatches()
  const all = [meta, claims, items, matches]

  if (!meta.data || !claims.data || !items.data || !matches.data) {
    const failed = all.find((query) => query.error)
    return failed ? (
      <ErrorState
        error={failed.error}
        busy={all.some((query) => query.isFetching)}
        onRetry={() => void Promise.all(all.map((query) => query.refetch()))}
      />
    ) : (
      <Loading />
    )
  }

  if (!claims.data.length && !items.data.length) {
    return (
      <EmptyState
        title={t.mine.empty}
        hint={t.mine.emptyHint}
        action={
          <div className="grid gap-2.5">
            <ButtonLink to="/report">{t.report.choose}</ButtonLink>
            <ButtonLink to="/" variant="line">
              {t.item.browseInstead}
            </ButtonLink>
          </div>
        }
      />
    )
  }

  const sorted = sortMine(meta.data, claims.data, items.data, matches.data)
  const { received, coming } = earnings(items.data)
  const rewards = [
    coming > 0 && t.mine.coming(formatKes(coming)),
    received > 0 && t.mine.received(formatKes(received)),
  ].filter(Boolean)

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-8">
      <Section title={t.mine.todo} entries={sorted.todo} />
      <Section title={t.mine.claims} entries={sorted.claims} />
      <Section
        title={t.mine.reports}
        entries={sorted.reports}
        note={rewards.length ? `${rewards.join(' ')}${meta.data.demo ? ` ${t.item.demoMoney}` : ''}` : undefined}
      />
    </div>
  )
}

export function MinePage() {
  useTitle(t.nav.mine)
  return (
    <>
      <PageHeader
        title={t.nav.mine}
        end={
          <>
            <NoticeLink />
            <span className="contents wide:hidden">
              <AccountButton />
            </span>
          </>
        }
      />
      <Lists />
    </>
  )
}
