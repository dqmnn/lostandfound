import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { HomePage } from './HomePage.tsx'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('HomePage', () => {
  it('says it is connected when the API answers', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ status: 'ok' })))
    renderPage()

    expect(await screen.findByText(t.health.up)).toBeInTheDocument()
  })

  it('says what to do when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('failed to fetch')))
    renderPage()

    expect(await screen.findByText(t.health.down)).toBeInTheDocument()
  })
})
