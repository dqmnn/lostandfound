import type { ReactNode } from 'react'
import { useMeta } from '../lib/queries.ts'
import type { Meta } from '../lib/types.ts'
import { PageHeader } from './PageHeader.tsx'
import { ErrorState, Loading } from './States.tsx'

interface Props {
  title: string
  back: string
  /** Beside the desk's list on a wide screen. */
  pane?: boolean
  children: (meta: Meta) => ReactNode
}

/** The heading of a page, then its content once the campus lists and rules are here. */
export function MetaGate({ title, back, pane = false, children }: Props) {
  const meta = useMeta()
  return (
    <>
      <PageHeader title={title} back={back} width={pane ? 'full' : 'form'} pane={pane} />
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
