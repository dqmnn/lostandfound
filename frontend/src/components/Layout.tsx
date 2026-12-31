import { ConciergeBell, Plus, Search, Tag, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { useUnread, useUser } from '../lib/queries.ts'
import { clearEnded, useEnded } from '../lib/session.ts'
import { AccountButton } from './AccountButton.tsx'
import { Button } from './Button.tsx'
import { LanguageSwitch } from './LanguageSwitch.tsx'
import { EmptyState } from './States.tsx'

interface Destination {
  to: string
  label: string
  icon: LucideIcon
  /** Unread notifications. */
  count?: number
  /** Other paths that belong to it. */
  also?: string
}

function destinations(worksAtADesk: boolean, unread: number): Destination[] {
  return [
    { to: '/', label: t.nav.browse, icon: Search, also: '/items' },
    { to: '/report', label: t.nav.report, icon: Plus },
    { to: '/mine', label: t.nav.mine, icon: Tag, count: unread },
    ...(worksAtADesk ? [{ to: '/desk', label: t.nav.desk, icon: ConciergeBell, also: '/admin' }] : []),
  ]
}

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`)

function Nav({ items, bottom }: { items: Destination[]; bottom: boolean }) {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label={t.nav.main}
      data-bottom-nav={bottom || undefined}
      className={
        bottom
          ? 'sticky bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-line bg-page pb-[env(safe-area-inset-bottom)] wide:hidden print:hidden'
          : 'flex gap-6'
      }
    >
      {items.map(({ to, label, icon: Icon, also, count = 0 }) => {
        const current = under(pathname, to) || (also !== undefined && under(pathname, also))
        const shape = bottom
          ? 'flex min-h-15 flex-col items-center justify-center gap-0.5 px-1 text-center text-xs'
          : `flex min-h-14 items-center gap-2 border-b-3 ${current ? 'border-stamp' : 'border-transparent'}`
        return (
          <Link
            key={to}
            to={to}
            aria-current={current ? 'page' : undefined}
            className={`${shape} font-semibold ${current ? 'text-stamp' : 'text-soft hover:text-ink'}`}
          >
            <span className={`relative ${count > 0 && !bottom ? 'mr-2.5' : ''}`}>
              <Icon aria-hidden className={bottom ? undefined : 'size-5'} />
              {count > 0 && (
                <span
                  aria-hidden
                  className="absolute -top-1.5 left-full -ml-2 min-w-5 rounded-md bg-stamp px-1 text-center text-xs font-bold text-page"
                >
                  {count}
                </span>
              )}
            </span>
            {label}
            {count > 0 && <span className="sr-only">, {t.notifications.unread(count)}</span>}
          </Link>
        )
      })}
    </nav>
  )
}

/** After moving to another page the focus goes to its content, as after a full page load. */
function useFocusOnNavigation() {
  const { pathname } = useLocation()
  const previous = useRef(pathname)
  useEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    document.getElementById('content')?.focus({ preventScroll: true })
  }, [pathname])
}

/** In place of the page when the API has blocked the account. */
function Blocked() {
  const navigate = useNavigate()
  return (
    <EmptyState
      as="h1"
      title={t.account.blocked}
      hint={t.errors.BANNED}
      action={
        <Button
          onClick={() => {
            void navigate('/', { replace: true, flushSync: true })
            clearEnded()
          }}
        >
          {t.account.goOn}
        </Button>
      }
    />
  )
}

/** The frame around every page: navigation below on a phone, above from 900px. */
export function Layout() {
  const user = useUser()
  const blocked = useEnded() === 'banned'
  const unread = useUnread()
  const items = destinations(user?.role === 'staff' || user?.role === 'admin', unread)
  useFocusOnNavigation()

  return (
    <div className="flex min-h-dvh flex-col print:min-h-0">
      <a
        href="#content"
        className="sr-only rounded-md bg-stamp font-bold text-page focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:px-4 focus:py-3"
      >
        {t.skipToContent}
      </a>
      <header className="hidden border-b border-line wide:block print:hidden">
        <div className="mx-auto flex max-w-[75rem] flex-wrap items-center justify-between gap-x-6 px-4">
          <Link to="/" className="flex min-h-14 items-center text-ref font-bold condensed-title">
            {t.appName}
          </Link>
          <div className="flex flex-wrap items-center gap-x-8">
            <Nav items={items} bottom={false} />
            <LanguageSwitch />
            <AccountButton />
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto flex w-full max-w-[75rem] flex-1 flex-col outline-none">
        {blocked ? <Blocked /> : <Outlet />}
      </main>
      <Nav items={items} bottom />
      <ScrollRestoration />
    </div>
  )
}
