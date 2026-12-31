import { useMemo, type ReactNode } from 'react'
import { t } from '../lib/i18n/index.ts'
import type { usePaged } from '../lib/queries.ts'
import { Button } from './Button.tsx'
import { ErrorState, Loading } from './States.tsx'

interface Props<Row> {
  query: ReturnType<typeof usePaged<Row>>
  /** Draws the rows read so far, or says there are none. */
  children: (rows: Row[]) => ReactNode
}

/** A list the API sends in pages, with "Show more". */
export function PagedList<Row>({ query, children }: Props<Row>) {
  const rows = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data])
  const retry = () => void query.refetch()

  if (!query.data) {
    return query.error ? <ErrorState error={query.error} busy={query.isFetching} onRetry={retry} /> : <Loading />
  }
  return (
    <>
      {children(rows)}
      {query.isError && <ErrorState error={query.error} busy={query.isFetching} onRetry={retry} />}
      {query.hasNextPage && (
        <div className="mt-4 text-center">
          <Button variant="line" inline busy={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            {t.browse.more}
          </Button>
        </div>
      )}
    </>
  )
}
