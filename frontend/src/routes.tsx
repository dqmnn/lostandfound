import type { RouteObject } from 'react-router-dom'
import { Layout } from './components/Layout.tsx'
import { RegisterPage, SignInPage } from './pages/AuthPages.tsx'
import { BrowsePage } from './pages/BrowsePage.tsx'
import { CrashPage } from './pages/CrashPage.tsx'
import { ItemPage } from './pages/ItemPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      {
        errorElement: <CrashPage />,
        children: [
          { path: '/', element: <BrowsePage /> },
          { path: '/items/:ref', element: <ItemPage /> },
          { path: '/signin', element: <SignInPage /> },
          { path: '/register', element: <RegisterPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]
