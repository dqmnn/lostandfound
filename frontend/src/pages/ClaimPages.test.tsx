import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { signIn, signOut } from '../lib/session.ts'
import type { Claim } from '../lib/types.ts'
import { failure, fakeApi, item, renderApp } from '../test/app.tsx'

beforeEach(() => signIn('abc'))
afterEach(() => {
  signOut()
  vi.unstubAllGlobals()
})

const claim = (changes: Partial<Claim> = {}): Claim => ({
  id: 'c1',
  status: 'pending',
  createdAt: '2026-01-15T09:00:00Z',
  rejectReason: null,
  rejectCode: null,
  paidAt: null,
  expiresAt: null,
  lostRef: 'LF-0002',
  waiverRequest: null,
  waiver: null,
  dispute: null,
  item: item(),
  payment: null,
  ...changes,
})

const none = { items: [], nextCursor: null }

/** A signed-in person's lists, around one found item. */
function api({ claims = [] as Claim[], reports = [] as object[], post }: {
  claims?: Claim[]
  reports?: object[]
  post?: (body: unknown) => Response
}) {
  return fakeApi((url, init) => {
    if (url.pathname === '/api/items/LF-0001') return Response.json(item())
    if (url.pathname === '/api/me/claims') return Response.json({ items: claims, nextCursor: null })
    if (url.pathname === '/api/me/items') return Response.json({ ...none, items: reports })
    if (url.pathname === '/api/items/LF-0001/claims') return post?.(JSON.parse(init?.body as string))
    return undefined
  })
}

const report = {
  ...item({ view: 'owner', ref: 'LF-0002', type: 'lost', status: 'searching', title: 'My phone', reward: 700 }),
  details: { contents: '', marks: 'Cracked corner', lastSpot: '' },
  earning: null,
}

describe('claiming', () => {
  it('links the matching lost report, with a waiver if asked', async () => {
    let sent: unknown
    api({
      reports: [report],
      post: (body) => {
        sent = body
        return Response.json(claim(), { status: 201 })
      },
    })
    renderApp('/items/LF-0001/claim')

    expect(await screen.findByText('Cracked corner')).toBeInTheDocument()
    expect(screen.getByText(t.claim.cost('KES 700'), { exact: false })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: t.claim.waive }))
    // Only an ID card may be waived for being one.
    expect(screen.queryByRole('radio', { name: t.claim.reasons.id_card })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: t.claim.send }))

    await waitFor(() => expect(sent).toEqual({ lostRef: 'LF-0002', waiver: { reason: 'hardship' } }))
  })

  it('writes the lost report in place, and says what to do at the claim limit', async () => {
    let sent: unknown
    api({
      post: (body) => {
        sent = body
        return failure(409, 'CLAIM_LIMIT')
      },
    })
    renderApp('/items/LF-0001/claim')

    await userEvent.selectOptions(await screen.findByLabelText(t.report.lostWhere), 'cafeteria')
    await userEvent.type(screen.getByLabelText(t.report.lostWhen), '2026-01-13')
    await userEvent.type(screen.getByLabelText(t.report.reward), '600')
    await userEvent.type(screen.getByLabelText(t.report.marks), 'Scratched')
    await userEvent.click(screen.getByRole('button', { name: t.claim.send }))

    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.CLAIM_LIMIT)
    expect(screen.getByRole('link', { name: t.claim.seeMine })).toHaveAttribute('href', '/mine')
    expect(screen.getByLabelText(t.report.marks)).toHaveValue('Scratched')
    expect(sent).toMatchObject({
      lostReport: { title: 'Silver phone', campus: 'main', location: 'cafeteria', reward: 600 },
    })
  })

  it('shows the claim already made instead of the form and of "This is mine"', async () => {
    api({ claims: [claim()] })
    const router = renderApp('/items/LF-0001')

    const see = await screen.findByRole('link', { name: t.claim.see })
    expect(screen.queryByRole('link', { name: t.item.claim })).not.toBeInTheDocument()
    await router.navigate('/items/LF-0001/claim')

    await waitFor(() => expect(router.state.location.pathname).toBe('/claims/c1'))
    expect(see).not.toBeInTheDocument()
  })
})

describe('paying and collecting', () => {
  const approved = claim({ status: 'approved', expiresAt: '2026-01-17T09:00:00Z', payment: { status: 'awaiting_payment', amount: 1000 } })
  const paid = claim({ status: 'paid', payment: { status: 'escrowed', amount: 1000 } })

  /** `state.claim` is what the API says now; `pay` answers the payment. */
  function money(state: { claim: Claim }, pay: () => Response | Promise<Response>) {
    return fakeApi((url) => {
      if (url.pathname === '/api/me/claims') return Response.json({ items: [state.claim], nextCursor: null })
      if (url.pathname === '/api/claims/c1/pay') return pay()
      if (url.pathname === '/api/claims/c1/pickup') {
        return Response.json({ code: '482913', triesLeft: 5, locked: false, disputed: false })
      }
      return undefined
    })
  }

  it('shows the split, pays once however often it is tapped, then shows the code', async () => {
    const state = { claim: approved }
    const asked = money(state, () => {
      state.claim = paid
      return Response.json(paid)
    })
    renderApp('/claims/c1')

    const button = await screen.findByRole('button', { name: t.pickup.pay.action('KES 1,000') })
    expect(screen.getByText(t.item.toFinder('800'))).toBeInTheDocument()
    expect(screen.getByText(t.item.toDesk('200'))).toBeInTheDocument()
    expect(screen.queryByText('482')).not.toBeInTheDocument()
    await userEvent.dblClick(button)

    expect(await screen.findByText(t.pickup.codeIs('4 8 2 9 1 3'))).toBeInTheDocument()
    expect(asked.filter((path) => path === '/api/claims/c1/pay')).toHaveLength(1)
    expect(document.title).not.toContain('482913')
    expect(JSON.stringify(localStorage)).not.toContain('482913')
  })

  it('reads the claim again when the connection is lost, rather than guessing', async () => {
    const state = { claim: approved }
    money(state, () => {
      // The money arrived, but the answer did not.
      state.claim = paid
      return Promise.reject(new TypeError('failed to fetch'))
    })
    renderApp('/claims/c1')

    await userEvent.click(await screen.findByRole('button', { name: t.pickup.pay.action('KES 1,000') }))

    expect(await screen.findByText('482')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.pickup.pay.action('KES 1,000') })).not.toBeInTheDocument()
  })

  it('hides a locked code and says how to get a new one', async () => {
    fakeApi((url) => {
      if (url.pathname === '/api/me/claims') return Response.json({ items: [paid], nextCursor: null })
      if (url.pathname === '/api/claims/c1/pickup') {
        return Response.json({ code: '482913', triesLeft: 0, locked: true, disputed: false })
      }
      return undefined
    })
    renderApp('/claims/c1')

    expect(await screen.findByRole('alert')).toHaveTextContent(t.pickup.locked)
    expect(screen.queryByText('482')).not.toBeInTheDocument()
  })

  it('needs a reason before a dispute is opened', async () => {
    const asked = money({ claim: paid }, () => Response.json(paid))
    renderApp('/claims/c1')

    await userEvent.click(await screen.findByRole('button', { name: t.pickup.dispute.open }))
    await userEvent.click(screen.getByRole('button', { name: t.pickup.dispute.action }))

    expect(screen.getByLabelText(t.pickup.dispute.reason)).toHaveAccessibleDescription(t.fields.required)
    expect(asked).not.toContain('/api/claims/c1/dispute')
  })
})
