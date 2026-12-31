import { Link, useLocation, useOutlet, useSearchParams } from 'react-router-dom'
import { AccountButton } from '../components/AccountButton.tsx'
import { ButtonLink } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { DeskSearch } from '../components/DeskSearch.tsx'
import { Field } from '../components/Field.tsx'
import { NoticeLink } from '../components/NoticeLink.tsx'
import { PagedList } from '../components/PagedList.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { QueueList } from '../components/QueueList.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { t } from '../lib/i18n/index.ts'
import { useMeta, usePaged, useUser } from '../lib/queries.ts'
import { queueViews, type Meta, type QueueRow, type User } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

/** How often an open desk list is read again, so two people do not work from old ones. */
const lookAgainMs = 20_000

/** What the head and the list both go by. */
function useDeskList(meta: Meta, user: User) {
  const [params, setParams] = useSearchParams()
  const view = queueViews.find((each) => each === params.get('view')) ?? 'claims'
  const admin = user.role === 'admin'
  const desk = meta.desks.find((each) => each.id === (admin ? params.get('desk') : user.desk))
  const name = desk?.name ?? (admin ? t.desk.allDesks : t.desk.yourDesk)

  const addressWith = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    return `?${next.toString()}`
  }

  return { view, admin, desk, name, addressWith, setParams }
}

/** The graphite head: the desk's name, the reference search and the lists. */
function Head({ meta, user, main }: { meta: Meta; user: User; main: boolean }) {
  const { view, admin, desk, name, addressWith } = useDeskList(meta, user)
  const working = Boolean(desk) || admin

  return (
    <PageHeader
      as={main ? 'h1' : 'p'}
      title={name}
      end={
        <>
          {admin && (
            <Link to="/admin" className={buttonClass({ variant: 'text' })}>
              {t.desk.admin}
            </Link>
          )}
          <NoticeLink />
          <span className="contents wide:hidden">
            <AccountButton />
          </span>
        </>
      }
      search={working && <DeskSearch reference={meta.reference} />}
    >
      {working && (
        <nav
          aria-label={t.desk.viewsNav}
          className="flex flex-wrap justify-between gap-x-1 text-note mid:justify-start mid:gap-x-5.5 mid:text-base"
        >
          {queueViews.map((each) => (
            <Link
              key={each}
              to={addressWith({ view: each })}
              preventScrollReset
              aria-current={view === each ? 'page' : undefined}
              className={`flex min-h-11 min-w-11 items-center justify-center border-b-2 font-semibold ${
                view === each ? 'border-accent text-ink' : 'border-transparent text-soft hover:text-ink'
              }`}
            >
              {t.desk.views[each]}
            </Link>
          ))}
        </nav>
      )}
    </PageHeader>
  )
}

function Queue({ meta, user, main }: { meta: Meta; user: User; main: boolean }) {
  const { pathname } = useLocation()
  const { view, admin, desk, name, addressWith, setParams } = useDeskList(meta, user)
  const query = usePaged<QueueRow>('/desk/queue', { view, ...(admin && desk && { desk: desk.id }) }, lookAgainMs)
  // Beside an open item the list comes before the page's heading, so it has none of its own.
  const Subheading = main ? 'h2' : 'p'

  return (
    <>
      {main && <QueueTitle name={name} />}
      {!desk && !admin ? (
        <EmptyState title={t.desk.noDesk} hint={t.desk.noDeskHint} />
      ) : (
        <div className="px-4 pt-4 pb-8">
          {admin && (
            <div className="mb-4">
              <Field label={t.desk.yourDesk}>
                {(control) => (
                  <select
                    {...control}
                    value={desk?.id ?? ''}
                    onChange={(event) => setParams(addressWith({ desk: event.target.value }), { replace: true })}
                  >
                    <option value="">{t.desk.allDesks}</option>
                    {meta.desks.map((each) => (
                      <option key={each.id} value={each.id}>
                        {each.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
          )}
          <Subheading className="mb-3 text-heading font-semibold">
            {view === 'disposal' ? t.desk.heading.disposal(meta.limits.disposalAfterDays) : t.desk.heading[view]}
          </Subheading>
          <PagedList query={query}>
            {(rows) => (
              <QueueList
                rows={rows}
                more={query.hasNextPage}
                view={view}
                meta={meta}
                showDesk={admin && !desk}
                main={main}
                read={query.isFetchedAfterMount}
                resetKey={`${view} ${desk?.id ?? ''} ${pathname}`}
              />
            )}
          </PagedList>
          <div className="mt-5">
            <ButtonLink to={`/desk/walk-in${addressWith({})}`} variant="line">
              {t.desk.walkIn}
            </ButtonLink>
          </div>
        </div>
      )}
    </>
  )
}

/** The tab is named after the list only while no item is open beside it. */
function QueueTitle({ name }: { name: string }) {
  useTitle(name)
  return null
}

/** The desk: its lists, and beside them on a wide screen whatever is open from them. */
export function DeskPage() {
  const outlet = useOutlet()
  const meta = useMeta()
  const user = useUser()

  if (!meta.data || !user) {
    return (
      <>
        <PageHeader title={t.nav.desk} />
        {meta.error ? <ErrorState error={meta.error} onRetry={() => void meta.refetch()} /> : <Loading />}
      </>
    )
  }

  return (
    <div className="flex flex-1 flex-col wide:grid wide:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] wide:grid-rows-[auto_1fr] wide:gap-x-6">
      {/* Above both on a wide screen. On a phone an open item has the screen to itself. */}
      <div className={`wide:col-span-2 ${outlet ? 'hidden wide:block' : 'mx-auto w-full max-w-2xl wide:max-w-none'}`}>
        <Head meta={meta.data} user={user} main={!outlet} />
      </div>
      <section
        aria-label={t.desk.viewsNav}
        className={outlet ? 'hidden wide:block' : 'mx-auto w-full max-w-2xl wide:max-w-none'}
      >
        <Queue meta={meta.data} user={user} main={!outlet} />
      </section>
      {outlet ? (
        // Opening something from the list moves the focus here, past the list beside it.
        <div data-content tabIndex={-1} className="flex flex-col outline-none max-wide:flex-1 wide:pr-4">
          {outlet}
        </div>
      ) : (
        <p className="hidden p-8 text-center text-soft wide:block">{t.desk.pick}</p>
      )}
    </div>
  )
}
