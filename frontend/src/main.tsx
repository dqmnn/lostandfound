import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import { createQueryClient } from './lib/queryClient.ts'
import { retry, retryDelay } from './lib/retry.ts'
import { watchForScans } from './lib/scan.ts'
import { routes } from './routes.tsx'

const queryClient = createQueryClient({ queries: { retry, retryDelay } })

// Before the router reads the address.
watchForScans()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={createBrowserRouter(routes)} />
    </QueryClientProvider>
  </StrictMode>,
)
