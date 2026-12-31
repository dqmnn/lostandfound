import { CircleUser } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { t } from '../lib/i18n/index.ts'
import { signInPath } from '../lib/next.ts'
import { useUser } from '../lib/queries.ts'
import { signOut, useToken } from '../lib/session.ts'
import { Button, ButtonLink } from './Button.tsx'
import { IconButton } from './IconButton.tsx'
import { LanguageSwitch } from './LanguageSwitch.tsx'
import { Sheet } from './Sheet.tsx'

/** Who is signed in and the way out, or the way in; and for everyone, the language. */
export function AccountButton() {
  const token = useToken()
  const user = useUser()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const here = `${pathname}${search}`

  async function leave() {
    close()
    // Away first, so that a private page does not ask to sign in again.
    await navigate('/', { replace: true, flushSync: true })
    signOut()
  }

  return (
    <>
      {!token && (
        // A phone has room for the icon only.
        <span className="hidden wide:block">
          <ButtonLink to={signInPath(here)} variant="text">
            {t.account.signIn}
          </ButtonLink>
        </span>
      )}
      <IconButton
        label={!token ? t.account.visitor : user ? t.account.named(user.name) : t.account.title}
        onClick={() => setOpen(true)}
      >
        <CircleUser aria-hidden />
      </IconButton>
      <Sheet open={open} onClose={close} title={token ? t.account.title : t.account.visitor}>
        {user && (
          <p className="mb-4">
            <span className="block font-semibold">{user.name}</span>
            <span className="block text-soft">{user.email}</span>
            <span className="block text-soft">{t.account.roles[user.role]}</span>
          </p>
        )}
        <div className="mb-4">
          <LanguageSwitch />
        </div>
        {token ? (
          <Button variant="line" onClick={() => void leave()}>
            {t.account.signOut}
          </Button>
        ) : (
          <div className="grid gap-2.5">
            <ButtonLink to={signInPath(here)} onClick={close}>
              {t.account.signIn}
            </ButtonLink>
            <ButtonLink to={signInPath(here, '/register')} variant="line" onClick={close}>
              {t.account.create}
            </ButtonLink>
          </div>
        )}
      </Sheet>
    </>
  )
}
