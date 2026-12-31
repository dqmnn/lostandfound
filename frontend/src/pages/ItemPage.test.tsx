import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import type { Item } from '../lib/types.ts'
import { fakeApi, item, renderApp } from '../test/app.tsx'

afterEach(() => vi.unstubAllGlobals())

async function open(changes: Partial<Item>) {
  fakeApi((url) => (url.pathname === '/api/items/LF-0001' ? Response.json(item(changes)) : undefined))
  renderApp('/items/LF-0001')
  await screen.findByRole('button', { name: t.item.share })
}

const claim = () => screen.queryByRole('link', { name: t.item.claim })
const foundIt = () => screen.queryByRole('link', { name: t.item.foundIt })

describe('the item page', () => {
  it('shows where a found item is, what it costs and how to claim it', async () => {
    await open({})

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Silver phone')
    expect(screen.getByText(t.statusAt.at_desk('Library Desk'))).toBeInTheDocument()
    expect(screen.getByText('Library Desk, ground floor')).toBeInTheDocument()
    expect(screen.getByText('Mon to Fri, 8:00 to 17:00')).toBeInTheDocument()
    expect(screen.getByText(t.item.costFrom('KES 500'))).toBeInTheDocument()
    expect(screen.getByText(t.item.toFinder('400'))).toBeInTheDocument()
    expect(screen.getByText(t.item.toDesk('100'))).toBeInTheDocument()
    expect(screen.getByText(t.item.noPhoto)).toBeInTheDocument()
    expect(claim()).toHaveAttribute('href', '/items/LF-0001/claim')
  })

  it('charges only the desk share for a walk-in', async () => {
    await open({ walkIn: true })

    expect(screen.getByText(t.item.costWalkIn('KES 100'))).toBeInTheDocument()
    expect(screen.queryByText(t.item.toFinder('400'))).not.toBeInTheDocument()
  })

  it('shows an ID card as a drawn card with no name', async () => {
    await open({ category: 'id_card', title: null, photo: null })

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(t.item.idCardTitle('found'))
    expect(screen.getByText(t.item.photoPrivate)).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('offers "I found this" on a lost item, with its reference', async () => {
    await open({ type: 'lost', status: 'searching', desk: null, reward: 900, description: 'Has a red case' })

    expect(screen.getByText('Has a red case')).toBeInTheDocument()
    expect(screen.getByText(t.item.rewardOffered('KES 900'))).toBeInTheDocument()
    expect(screen.getByText(t.item.toFinder('720'))).toBeInTheDocument()
    expect(foundIt()).toHaveAttribute('href', '/report/found?lost=LF-0001')
    expect(claim()).not.toBeInTheDocument()
  })

  it('does not offer a finder their own item, and tells them what to do', async () => {
    await open({ view: 'owner', status: 'reported', expiresAt: '2026-01-16T06:40:00Z' })

    expect(screen.getByText(t.next.reported({ desk: 'Library Desk', by: 'Friday, 9:40' }))).toBeInTheDocument()
    expect(claim()).not.toBeInTheDocument()
    expect(screen.queryByText(t.item.cost)).not.toBeInTheDocument()
  })

  it('says so when the item is not there', async () => {
    fakeApi(() => undefined)
    renderApp('/items/LF-9999')

    expect(await screen.findByRole('heading', { level: 1, name: t.item.gone })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: t.item.browseInstead })).toHaveAttribute('href', '/')
  })
})
