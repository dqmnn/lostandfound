import type { RouteObject } from 'react-router-dom'
import { Layout } from './components/Layout.tsx'
import { CrashPage } from './pages/CrashPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [{ errorElement: <CrashPage />, children: [{ path: '*', element: <NotFoundPage /> }] }],
  },
]
