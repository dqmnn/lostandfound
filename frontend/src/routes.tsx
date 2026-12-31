import type { RouteObject } from 'react-router-dom'
import { Layout } from './components/Layout.tsx'
import { RequireRole } from './components/RequireRole.tsx'
import { RequireUser } from './components/RequireUser.tsx'
import { AdminPage } from './pages/AdminPage.tsx'
import { AuditPage } from './pages/AuditPage.tsx'
import { RegisterPage, SignInPage } from './pages/AuthPages.tsx'
import { BrowsePage } from './pages/BrowsePage.tsx'
import { ClaimFormPage } from './pages/ClaimFormPage.tsx'
import { ClaimPage } from './pages/ClaimPage.tsx'
import { CrashPage } from './pages/CrashPage.tsx'
import { DeskFormPage } from './pages/DeskFormPage.tsx'
import { DeskItemPage } from './pages/DeskItemPage.tsx'
import { DeskPage } from './pages/DeskPage.tsx'
import { DesksPage } from './pages/DesksPage.tsx'
import { DisputesPage } from './pages/DisputesPage.tsx'
import { LedgerPage } from './pages/LedgerPage.tsx'
import { ItemPage } from './pages/ItemPage.tsx'
import { MinePage } from './pages/MinePage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { NotificationsPage } from './pages/NotificationsPage.tsx'
import { PrintTagPage } from './pages/PrintTagPage.tsx'
import { ReportFoundPage } from './pages/ReportFoundPage.tsx'
import { EditReportPage, ReportLostPage } from './pages/ReportLostPage.tsx'
import { ReportPage } from './pages/ReportPage.tsx'
import { SlipPage } from './pages/SlipPage.tsx'
import { UsersPage } from './pages/UsersPage.tsx'
import { WalkInPage } from './pages/WalkInPage.tsx'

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
          { path: '/report', element: <ReportPage /> },
          {
            element: <RequireUser />,
            children: [
              { path: '/report/found', element: <ReportFoundPage /> },
              { path: '/report/lost', element: <ReportLostPage /> },
              { path: '/items/:ref/edit', element: <EditReportPage /> },
              { path: '/items/:ref/slip', element: <SlipPage /> },
              { path: '/items/:ref/claim', element: <ClaimFormPage /> },
              { path: '/claims/:id', element: <ClaimPage /> },
              { path: '/mine', element: <MinePage /> },
              { path: '/mine/notifications', element: <NotificationsPage /> },
              {
                element: <RequireRole roles={['admin']} />,
                children: [
                  { path: '/admin', element: <AdminPage /> },
                  { path: '/admin/ledger', element: <LedgerPage /> },
                  { path: '/admin/disputes', element: <DisputesPage /> },
                  { path: '/admin/users', element: <UsersPage /> },
                  { path: '/admin/desks', element: <DesksPage /> },
                  { path: '/admin/desks/new', element: <DeskFormPage /> },
                  { path: '/admin/desks/:id', element: <DeskFormPage /> },
                  { path: '/admin/audit', element: <AuditPage /> },
                ],
              },
              {
                element: <RequireRole roles={['staff', 'admin']} />,
                children: [
                  // On its own, without the desk's lists, so that it prints alone.
                  { path: '/desk/items/:ref/tag', element: <PrintTagPage /> },
                  {
                    path: '/desk',
                    element: <DeskPage />,
                    children: [
                      { path: 'items/:ref', element: <DeskItemPage /> },
                      { path: 'walk-in', element: <WalkInPage /> },
                    ],
                  },
                ],
              },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]
