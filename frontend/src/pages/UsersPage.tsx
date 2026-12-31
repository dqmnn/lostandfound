import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AdminFrame } from '../components/AdminFrame.tsx'
import { Button } from '../components/Button.tsx'
import { ConfirmAction } from '../components/ConfirmAction.tsx'
import { Contact } from '../components/DeskRecord.tsx'
import { DeskNotice, type Notice } from '../components/DeskNotice.tsx'
import { Field } from '../components/Field.tsx'
import { PagedList } from '../components/PagedList.tsx'
import { EmptyState } from '../components/States.tsx'
import { api } from '../lib/api.ts'
import { overtakenMessage } from '../lib/errors.ts'
import { textOf } from '../lib/form.ts'
import { t } from '../lib/i18n/index.ts'
import { useMeta, usePaged, useUser } from '../lib/queries.ts'
import type { AdminUser, Meta, Role } from '../lib/types.ts'

const words = t.admin.users
const roles: Role[] = ['user', 'staff', 'admin']

interface ActionProps {
  person: AdminUser
  onNotice: (notice: Notice) => void
}

const patch = (person: AdminUser, body: object) => api(`/admin/users/${person.id}`, { method: 'PATCH', body })

const overtakenBy = (onNotice: ActionProps['onNotice']) => (error: unknown) =>
  onNotice({ text: overtakenMessage(error), problem: true })

function ChangeRole({ person, meta, onNotice }: ActionProps & { meta: Meta }) {
  const box = useRef<HTMLSelectElement>(null)
  const [role, setRole] = useState<Role>(person.role)
  const [desk, setDesk] = useState(person.desk ?? '')
  const [missing, setMissing] = useState(false)

  return (
    <ConfirmAction
      action={words.save}
      opener={words.changeRole}
      variant="line"
      title={words.changeTitle(person.name)}
      keep={words.keep}
      onOvertaken={overtakenBy(onNotice)}
      ready={() => {
        const wrong = role === 'staff' && !desk
        setMissing(wrong)
        if (wrong) box.current?.focus()
        return !wrong
      }}
      perform={async () => {
        await patch(person, role === 'staff' ? { role, desk } : { role })
        onNotice({ text: words.roleChanged(person.name) })
      }}
    >
      <p className="mb-3">{words.changeText}</p>
      <div className="grid gap-3">
        <Field label={words.role}>
          {(control) => (
            <select {...control} value={role} onChange={(event) => setRole(event.target.value as Role)}>
              {roles.map((each) => (
                <option key={each} value={each}>
                  {t.account.roles[each]}
                </option>
              ))}
            </select>
          )}
        </Field>
        {role === 'staff' && (
          <Field label={words.desk} error={missing ? t.fields.required : undefined}>
            {(control) => (
              <select {...control} ref={box} value={desk} onChange={(event) => setDesk(event.target.value)}>
                <option value="">{words.chooseDesk}</option>
                {meta.desks.map((each) => (
                  <option key={each.id} value={each.id}>
                    {each.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
      </div>
    </ConfirmAction>
  )
}

function Block({ person, onNotice }: ActionProps) {
  const { banned, name } = person
  return (
    <ConfirmAction
      action={banned ? words.unblock : words.block}
      variant={banned ? 'line' : 'danger'}
      title={banned ? words.unblockTitle(name) : words.blockTitle(name)}
      keep={words.keep}
      onOvertaken={overtakenBy(onNotice)}
      perform={async () => {
        await patch(person, { banned: !banned })
        onNotice({ text: banned ? words.unblockedDone(name) : words.blockedDone(name) })
      }}
    >
      <p>{banned ? words.unblockText : words.blockText}</p>
    </ConfirmAction>
  )
}

function Account({ person, meta, own, onNotice }: ActionProps & { meta: Meta; own: boolean }) {
  const desk = meta.desks.find((each) => each.id === person.desk)?.name
  const role = t.account.roles[person.role]

  return (
    <li className="border-t border-line py-3">
      <h2 className="font-bold">
        {person.name}
        {person.banned && <span className="text-red">, {words.blocked}</span>}
      </h2>
      <p className="text-sm text-soft">{desk ? words.worksAt(role, desk) : role}</p>
      <div className="text-sm text-soft">
        <Contact person={person} />
      </div>
      {own || person.demo ? (
        <p className="mt-1 text-note">{own ? words.you : words.demo}</p>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-2.5">
          <ChangeRole person={person} meta={meta} onNotice={onNotice} />
          <Block person={person} onNotice={onNotice} />
        </div>
      )}
    </li>
  )
}

export function UsersPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const meta = useMeta()
  const me = useUser()
  const query = usePaged<AdminUser>('/admin/users', q ? { q } : {})
  const [notice, setNotice] = useState<Notice | null>(null)

  return (
    <AdminFrame title={t.admin.pages.users}>
      <form
        key={q}
        role="search"
        noValidate
        className="flex flex-wrap items-end gap-2.5"
        onSubmit={(event) => {
          event.preventDefault()
          const next = textOf(new FormData(event.currentTarget), 'q')
          setParams(next ? { q: next } : {}, { replace: true })
        }}
      >
        <div className="flex-[1_1_12rem]">
          <Field label={words.search}>
            {(control) => (
              <input
                {...control}
                type="search"
                name="q"
                defaultValue={q}
                maxLength={meta.data?.limits.text.searchMax}
              />
            )}
          </Field>
        </div>
        <Button type="submit" variant="line" inline>
          {words.searchSubmit}
        </Button>
      </form>
      <DeskNotice notice={notice} />
      {/* A search that has been answered is read out. */}
      {q && (
        <p role="status" className="sr-only">
          {query.data ? words.results(query.data.pages.flatMap((page) => page.items).length) : ''}
        </p>
      )}
      <PagedList query={query}>
        {(rows) =>
          !rows.length ? (
            <EmptyState title={words.empty} hint={words.emptyHint} />
          ) : (
            meta.data && (
              <ul className="mt-4 border-b border-line">
                {rows.map((person) => (
                  <Account
                    key={person.id}
                    person={person}
                    meta={meta.data}
                    own={person.id === me?.id}
                    onNotice={setNotice}
                  />
                ))}
              </ul>
            )
          )
        }
      </PagedList>
    </AdminFrame>
  )
}
