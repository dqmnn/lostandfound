import type { ReactNode } from 'react'
import { useTitle } from '../lib/useTitle.ts'
import { PageHeader } from './PageHeader.tsx'

/** A page under Admin. */
export function AdminFrame({ title, back = '/admin', children }: { title: string; back?: string; children: ReactNode }) {
  useTitle(title)
  return (
    <>
      <PageHeader title={title} back={back} width="list" />
      <div className="mx-auto w-full max-w-2xl px-4 pt-5 pb-8">{children}</div>
    </>
  )
}
