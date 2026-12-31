import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import { ApiError } from './lib/api.ts'
import { onSessionChange } from './lib/session.ts'
import { routes } from './routes.tsx'

const queryClient = new QueryClient({
  defaultOptions: {
    // An answer from the API will not change on a second try; a lost connection might.
    queries: { retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500 && error.status > 0) },
  },
})

// What one person was sent is not kept for the next. Only what anyone may see stays.
onSessionChange(() => queryClient.removeQueries({ predicate: (query) => !['meta', 'feed'].includes(query.queryKey[0] as string) }))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={createBrowserRouter(routes)} />
    </QueryClientProvider>
  </StrictMode>,
)
