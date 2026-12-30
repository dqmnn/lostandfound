import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api.ts'
import { t } from '../lib/i18n/index.ts'

/** A placeholder that shows the app and the API are wired together. */
export function HomePage() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => api<{ status: 'ok' }>('/health', { signal }),
  })

  return (
    <main className="p-4">
      <h1>{t.appName}</h1>
      <p role="status">
        {health.isPending ? t.health.checking : health.isError ? t.health.down : t.health.up}
      </p>
    </main>
  )
}
