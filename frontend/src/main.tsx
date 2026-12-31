import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import { ApiError } from './lib/api.ts'
import { createQueryClient } from './lib/queryClient.ts'
import { watchForScans } from './lib/scan.ts'
import { routes } from './routes.tsx'

const queryClient = createQueryClient({
  // An answer from the API will not change on a second try; a lost connection might.
  queries: { retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500 && error.status > 0) },
})

// Before the router reads the address.
watchForScans()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={createBrowserRouter(routes)} />
    </QueryClientProvider>
  </StrictMode>,
)
