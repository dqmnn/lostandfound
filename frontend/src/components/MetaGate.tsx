import type { ReactNode } from 'react'
import { useMeta } from '../lib/queries.ts'
import type { Meta } from '../lib/types.ts'
import { PageHeader } from './PageHeader.tsx'
import { ErrorState, Loading } from './States.tsx'

/** The heading of a page, then its content once the campus lists and rules are here. */
export function MetaGate({ title, back, children }: { title: string; back: string; children: (meta: Meta) => ReactNode }) {
  const meta = useMeta()
  return (
    <>
      <PageHeader title={title} back={back} width="form" />
      {meta.data ? (
        children(meta.data)
      ) : meta.isError ? (
        <ErrorState error={meta.error} busy={meta.isFetching} onRetry={() => void meta.refetch()} />
      ) : (
        <Loading />
      )}
    </>
  )
}
