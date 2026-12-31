import type { ReactNode } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Button } from '../components/Button.tsx'
import { buttonClass } from '../components/buttonClass.ts'
import { Field } from '../components/Field.tsx'
import { FormError } from '../components/FormError.tsx'
import { LanguageSwitch } from '../components/LanguageSwitch.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { api } from '../lib/api.ts'
import { textOf, useForm } from '../lib/form.ts'
import { t } from '../lib/i18n/index.ts'
import { safeNext, signInPath } from '../lib/next.ts'
import { useMeta } from '../lib/queries.ts'
import { mustScanAgain } from '../lib/scan.ts'
import { signIn, useEnded, useToken } from '../lib/session.ts'
import type { Role } from '../lib/types.ts'
import { useTitle } from '../lib/useTitle.ts'

const roles: Role[] = ['user', 'staff', 'admin']

interface Session {
  token: string
}

/** Both pages: once there is a session, on to where the person was going. */
function AccountPage({ title, children }: { title: string; children: (next: string) => ReactNode }) {
  const next = safeNext(useSearchParams()[0].get('next'))
  const token = useToken()
  useTitle(title)
  if (token) return <Navigate to={next} replace />
  return (
    <>
      <PageHeader
        title={title}
        back="/"
        width="form"
        end={
          // The top bar has it on a wide screen.
          <span className="wide:hidden">
            <LanguageSwitch />
          </span>
        }
      />
      <div className="mx-auto grid w-full max-w-md gap-4 px-4 pt-5 pb-8">{children(next)}</div>
    </>
  )
}

function DemoSignIn() {
  const { busy, failure, submit } = useForm()
  return (
    <form
      noValidate
      aria-labelledby="demo-heading"
      className="rounded-lg bg-card p-4 shadow-card"
      onSubmit={(event) => {
        const role = (event.nativeEvent.submitter as HTMLButtonElement).value
        submit(async () => {
          const { token } = await api<Session>('/auth/demo', { method: 'POST', body: { role } })
          signIn(token)
        })(event)
      }}
    >
      <h2 id="demo-heading" className="text-heading font-semibold">
        {t.account.demoTitle}
      </h2>
      <p className="mt-1 mb-3 text-note text-soft">{t.account.demoHint}</p>
      <div className="grid gap-2.5">
        {roles.map((role) => (
          <Button key={role} type="submit" value={role} variant="line" busy={busy}>
            {t.account.tryAs[role]}
          </Button>
        ))}
      </div>
      <FormError error={failure} />
    </form>
  )
}

function SignInForm({ next }: { next: string }) {
  const meta = useMeta()
  const ended = useEnded()
  const { errors, failure, busy, submit } = useForm()

  return (
    <>
      {ended === 'expired' && (
        <p role="status" className="font-semibold">
          {t.errors.UNAUTHENTICATED}
        </p>
      )}
      {mustScanAgain() && (
        <p role="status" className="font-semibold">
          {t.account.scanAgain}
        </p>
      )}
      {meta.data?.demo && <DemoSignIn />}
      <form
        noValidate
        className="grid gap-4 rounded-lg bg-card p-4 shadow-card"
        onSubmit={submit(async (data) => {
          const body = { email: textOf(data, 'email'), password: data.get('password') }
          const { token } = await api<Session>('/auth/login', { method: 'POST', body })
          signIn(token)
        })}
      >
        <Field label={t.account.email} error={errors.email}>
          {(control) => <input {...control} name="email" type="email" autoComplete="username" required />}
        </Field>
        <Field label={t.account.password} error={errors.password}>
          {(control) => <input {...control} name="password" type="password" autoComplete="current-password" required />}
        </Field>
        <FormError error={failure} />
        <Button type="submit" busy={busy}>
          {t.account.signIn}
        </Button>
      </form>
      <p className="text-center">
        <Link to={signInPath(next, '/register')} replace className={buttonClass({ variant: 'text' })}>
          {t.account.create}
        </Link>
      </p>
    </>
  )
}

function RegisterForm({ next }: { next: string }) {
  const meta = useMeta()
  const { errors, failure, busy, submit } = useForm()
  const limits = meta.data?.limits

  return (
    <>
      {meta.data?.demo && <p className="font-semibold">{t.account.demoRegister}</p>}
      <form
        noValidate
        className="grid gap-4 rounded-lg bg-card p-4 shadow-card"
        onSubmit={submit(async (data) => {
          const body = {
            name: textOf(data, 'name'),
            email: textOf(data, 'email'),
            password: data.get('password'),
            phone: textOf(data, 'phone'),
          }
          const { token } = await api<Session>('/auth/register', { method: 'POST', body })
          signIn(token)
        })}
      >
        <Field label={t.account.name} error={errors.name}>
          {(control) => (
            <input {...control} name="name" autoComplete="name" required maxLength={limits?.text.nameMax} />
          )}
        </Field>
        <Field label={t.account.email} error={errors.email}>
          {(control) => (
            <input {...control} name="email" type="email" autoComplete="username" required maxLength={limits?.text.emailMax} />
          )}
        </Field>
        <Field
          label={t.account.password}
          hint={limits && t.account.passwordHint(limits.passwordMin)}
          error={errors.password}
        >
          {(control) => (
            <input
              {...control}
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={limits?.passwordMin}
            />
          )}
        </Field>
        <Field label={t.account.phone} hint={t.account.phoneHint} error={errors.phone}>
          {(control) => (
            <input
              {...control}
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={limits?.text.phoneMax}
              // The API takes digits and spaces, with or without a leading plus.
              pattern="\+?[0-9 ]{7,}"
              title={t.account.phoneHint}
            />
          )}
        </Field>
        <FormError error={failure} />
        <Button type="submit" busy={busy}>
          {t.account.create}
        </Button>
      </form>
      <p className="text-center">
        <Link to={signInPath(next)} replace className={buttonClass({ variant: 'text' })}>
          {t.account.haveOne}
        </Link>
      </p>
    </>
  )
}

export function SignInPage() {
  return <AccountPage title={t.account.signIn}>{(next) => <SignInForm next={next} />}</AccountPage>
}

export function RegisterPage() {
  return <AccountPage title={t.account.create}>{(next) => <RegisterForm next={next} />}</AccountPage>
}
