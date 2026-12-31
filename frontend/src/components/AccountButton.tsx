import { CircleUser } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { signInPath } from '../lib/next.ts'
import { useUser } from '../lib/queries.ts'
import { signOut, useToken } from '../lib/session.ts'
import { Button } from './Button.tsx'
import { buttonClass } from './buttonClass.ts'
import { IconButton } from './IconButton.tsx'
import { LanguageSwitch } from './LanguageSwitch.tsx'
import { Sheet } from './Sheet.tsx'

/** "Sign in" for a visitor; for a person, who they are and the way out. */
export function AccountButton() {
  const token = useToken()
  const user = useUser()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [open, setOpen] = useState(false)

  if (!token) {
    return (
      <Link to={signInPath(`${pathname}${search}`)} className={`${buttonClass({ variant: 'text' })} whitespace-nowrap`}>
        {t.account.signIn}
      </Link>
    )
  }

  async function leave() {
    setOpen(false)
    // Away first, so that a private page does not ask to sign in again.
    await navigate('/', { replace: true, flushSync: true })
    signOut()
  }

  return (
    <>
      <IconButton label={user ? t.account.named(user.name) : t.account.title} onClick={() => setOpen(true)}>
        <CircleUser aria-hidden />
      </IconButton>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.account.title}>
        {user && (
          <p className="mb-4">
            <span className="block font-bold">{user.name}</span>
            <span className="block text-soft">{user.email}</span>
            <span className="block text-soft">{t.account.roles[user.role]}</span>
          </p>
        )}
        {/* The top bar has it on a wide screen. */}
        <div className="mb-4 wide:hidden">
          <LanguageSwitch />
        </div>
        <Button variant="line" onClick={() => void leave()}>
          {t.account.signOut}
        </Button>
      </Sheet>
    </>
  )
}
