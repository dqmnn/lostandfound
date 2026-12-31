import { useEffect } from 'react'
import { t } from './i18n/index.ts'

/** Names the browser tab and the history entry after the page. */
export function useTitle(page: string) {
  useEffect(() => {
    document.title = t.pageTitle(page)
  }, [page])
}
