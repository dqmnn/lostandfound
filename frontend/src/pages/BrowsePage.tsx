import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AccountButton } from '../components/AccountButton.tsx'
import { Button, ButtonLink } from '../components/Button.tsx'
import { FilterSheet } from '../components/FilterSheet.tsx'
import { IconButton } from '../components/IconButton.tsx'
import { ItemCard } from '../components/ItemCard.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { SearchBox } from '../components/SearchBox.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { EmptyState, ErrorState, Loading } from '../components/States.tsx'
import { feedQuery, noNarrowing, readFilters, rememberCampus, type Filters } from '../lib/browse.ts'
import { formatKes, formatRelativeDay } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { photoUrl } from '../lib/photo.ts'
import { useFeed, useMeta } from '../lib/queries.ts'
import { locationKeys, type Item, type Meta } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

// Two cards wide on a phone (one if the text is very large), then three, then four.
const grid =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-3 px-4 pt-4 pb-6 mid:grid-cols-3 mid:gap-4 full:grid-cols-4'

const placeholders = (
  <div className={grid}>
    {[0, 1, 2, 3].map((n) => (
      <div key={n} className="overflow-hidden rounded-lg bg-card">
        <div className="aspect-4/3 bg-wash" />
        <div className="p-3">
          <div className="h-4 w-4/5 rounded-sm bg-wash" />
          <div className="mt-2 h-4 w-3/5 rounded-sm bg-wash" />
          <div className="mt-3 h-6 w-1/2 rounded-sm bg-wash" />
        </div>
      </div>
    ))}
  </div>
)

/** Where a found item is held, or what is offered for a lost one. Its status is that of the whole list. */
function badge(item: Item, meta: Meta) {
  if (item.type === 'found') return meta.desks.find((desk) => desk.id === item.desk)?.name
  return item.reward === null ? undefined : t.item.rewardBadge(formatKes(item.reward))
}

interface ResultsProps {
  meta: Meta
  filters: Filters
  narrowed: boolean
  onClear: () => void
}

function Results({ meta, filters, narrowed, onClear }: ResultsProps) {
  const feed = useFeed(feedQuery(filters), true)
  const items = feed.data?.pages.flatMap((page) => page.items) ?? []
  const empty = items.length === 0 && !feed.isPlaceholderData
  const found = filters.type === 'found'

  let body
  if (!feed.data) {
    body = feed.isError ? (
      <ErrorState error={feed.error} busy={feed.isFetching} onRetry={() => void feed.refetch()} />
    ) : (
      <Loading>{placeholders}</Loading>
    )
  } else if (empty) {
    body = narrowed ? (
      <EmptyState
        title={t.browse.noMatch}
        hint={t.browse.noMatchHint}
        action={
          <Button variant="line" onClick={onClear}>
            {t.browse.clear}
          </Button>
        }
      />
    ) : (
      <EmptyState
        title={found ? t.browse.noneFound : t.browse.noneLost}
        hint={found ? t.browse.noneFoundHint : t.browse.noneLostHint}
        action={
          <ButtonLink to={found ? '/report/found' : '/report/lost'} variant="line">
            {found ? t.browse.reportFound : t.browse.reportLost}
          </ButtonLink>
        }
      />
    )
  } else {
    body = (
      <div aria-busy={feed.isPlaceholderData} className={feed.isPlaceholderData ? 'opacity-60' : undefined}>
        <ul className={grid}>
          {items.map((item) => (
            <li key={item.ref}>
              <ItemCard
                to={`/items/${item.ref}`}
                photo={item.photo ? photoUrl(item.photo) : null}
                category={item.category}
                title={item.title ?? t.item.idCardTitle(item.type)}
                place={t.locations[item.location]}
                date={formatRelativeDay(item.date)}
                badge={badge(item, meta)}
              />
            </li>
          ))}
        </ul>
        {feed.isError && <ErrorState error={feed.error} onRetry={() => void feed.fetchNextPage()} />}
        {feed.hasNextPage && !feed.isError && (
          <div className="px-4 pb-6 text-center">
            <Button variant="line" inline busy={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
              {t.browse.more}
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      {/* Always here, so that a change in it is read out, down to nothing matching. */}
      <p role="status" className="sr-only">
        {feed.data && t.browse.results(items.length)}
      </p>
      {body}
    </>
  )
}

/** The two tabs, with how many of each match. */
function TypeTabs({ filters, linkTo }: { filters: Filters; linkTo: (type: Filters['type']) => string }) {
  // The same request the results make, so it is made once.
  const counts = useFeed(feedQuery(filters), true).data?.pages[0]?.counts
  return (
    <nav aria-label={t.browse.typeNav} className="flex flex-wrap gap-x-5.5">
      {(['found', 'lost'] as const).map((type) => (
        <Link
          key={type}
          to={linkTo(type)}
          preventScrollReset
          aria-current={filters.type === type ? 'page' : undefined}
          className={`flex min-h-11 min-w-11 items-center border-b-2 font-semibold ${
            filters.type === type ? 'border-accent text-ink' : 'border-transparent text-soft hover:text-ink'
          }`}
        >
          {t.browse[type](counts?.[type] ?? null)}
        </Link>
      ))}
    </nav>
  )
}

function Browse({ meta }: { meta: Meta }) {
  const [params, setParams] = useSearchParams()
  const [sheet, setSheet] = useState<'filters' | 'campus' | null>(null)
  const filters = readFilters(params, meta)
  const campus = meta.campuses.find((each) => each.key === filters.campus)
  const narrowings = [filters.category, filters.location, filters.from || filters.to].filter(Boolean).length

  const addressWith = useCallback((changes: Partial<Filters>) => (previous: URLSearchParams) => {
    const next = new URLSearchParams(previous)
    for (const [name, value] of Object.entries(changes)) {
      if (value && !(name === 'type' && value === 'found')) next.set(name, value)
      else next.delete(name)
    }
    return next
  }, [])

  const change = useCallback(
    (changes: Partial<Filters>, replace = false) =>
      setParams(addressWith(changes), { replace, preventScrollReset: true }),
    [addressWith, setParams],
  )
  // Typing replaces the address, so that Back leaves the page rather than undoing letters.
  const search = useCallback((q: string) => change({ q }, true), [change])

  // The campus is always in the address, so that a copied link shows the same list.
  const missingCampus = params.get('campus') !== filters.campus
  useEffect(() => {
    if (missingCampus) change({ campus: filters.campus }, true)
  }, [missingCampus, filters.campus, change])

  const clear = () => change({ ...noNarrowing, q: '' })
  const chooseCampus = (key: string) => {
    rememberCampus(key)
    setSheet(null)
    // A place on one campus may not be on another.
    change({ campus: key, location: '' })
  }

  return (
    <>
      <PageHeader
        title={t.browse.title}
        end={
          // The top bar has it on a wide screen.
          <span className="contents wide:hidden">
            <AccountButton />
          </span>
        }
      />
      <div className="px-4">
        <div className="-mt-2 mb-1">
          <Button variant="text" onClick={() => setSheet('campus')}>
            <span>
              <span className="sr-only">{t.browse.campus}: </span>
              {campus?.name ?? t.browse.allCampuses}
            </span>
            <ChevronDown aria-hidden className="-ml-1 size-5" />
          </Button>
        </div>
        <div className="max-w-xl">
          <SearchBox
            value={filters.q}
            placeholder={filters.type === 'found' ? t.browse.searchFound : t.browse.searchLost}
            maxLength={meta.limits.text.searchMax}
            onSearch={search}
            end={
              <IconButton
                label={narrowings ? t.browse.filtersOn(narrowings) : t.browse.filters}
                onClick={() => setSheet('filters')}
              >
                <SlidersHorizontal aria-hidden className="size-5" />
                {narrowings > 0 && <span className="text-accent">{narrowings}</span>}
              </IconButton>
            }
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 border-b border-line">
          <TypeTabs
            filters={filters}
            linkTo={(type) => `?${addressWith({ type })(params).toString()}`}
          />
          {narrowings > 0 && (
            <Button variant="text" onClick={() => change(noNarrowing)}>
              {t.browse.clear}
            </Button>
          )}
        </div>
      </div>

      <Results meta={meta} filters={filters} narrowed={narrowings > 0 || filters.q !== ''} onClear={clear} />

      <FilterSheet
        open={sheet === 'filters'}
        onClose={() => setSheet(null)}
        current={filters}
        locations={campus?.locations ?? locationKeys}
        onApply={(chosen) => {
          setSheet(null)
          change(chosen)
        }}
      />
      <Sheet open={sheet === 'campus'} onClose={() => setSheet(null)} title={t.browse.chooseCampus}>
        <ul className="grid gap-2.5">
          {[...meta.campuses, { key: 'all', name: t.browse.allCampuses }].map(({ key, name }) => (
            <li key={key}>
              <Button variant={key === filters.campus ? 'solid' : 'line'} aria-pressed={key === filters.campus} onClick={() => chooseCampus(key)}>
                {name}
              </Button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  )
}

export function BrowsePage() {
  useTitle(t.browse.title)
  const meta = useMeta()
  if (meta.data) return <Browse meta={meta.data} />
  return (
    <>
      <PageHeader title={t.browse.title} />
      {meta.isError ? (
        <ErrorState error={meta.error} busy={meta.isFetching} onRetry={() => void meta.refetch()} />
      ) : (
        <Loading>{placeholders}</Loading>
      )}
    </>
  )
}
