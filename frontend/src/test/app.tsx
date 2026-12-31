// The whole app on a made-up API, for tests of its pages.
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { vi } from 'vitest'
import { createQueryClient } from '../lib/queryClient.ts'
import { routes } from '../routes.tsx'
import type { Item, Meta } from '../lib/types.ts'

export const meta: Meta = {
  demo: true,
  currency: 'KES',
  finderSharePercent: 80,
  reference: { prefix: 'LF', digits: 4 },
  categories: [
    { key: 'electronics', minReward: 500 },
    { key: 'id_card', minReward: 100 },
    { key: 'other', minReward: 50 },
  ],
  locations: ['main_library', 'cafeteria'],
  campuses: [
    { key: 'main', name: 'Main campus', locations: ['main_library', 'cafeteria'] },
    { key: 'town', name: 'Town campus', locations: ['cafeteria'] },
  ],
  desks: [
    {
      id: 'desk1',
      campus: 'main',
      name: 'Library Desk',
      place: 'ground floor',
      hours: { days: [1, 2, 3, 4, 5], open: '08:00', close: '17:00' },
    },
  ],
  limits: {
    maxOpenClaims: 3,
    maxReward: 100_000,
    passwordMin: 8,
    photoMaxBytes: 2 * 1024 * 1024,
    photoMaxDimension: 1600,
    reportExpiryHours: 48,
    approvalExpiryHours: 48,
    collectionFlagDays: 14,
    disposalAfterDays: 90,
    pickupCodeDigits: 6,
    text: {
      nameMax: 80,
      emailMax: 254,
      phoneMax: 20,
      titleMax: 80,
      descriptionMax: 500,
      detailMax: 500,
      spotMax: 120,
      reasonMax: 300,
      searchMax: 80,
    },
  },
}

export const item = (changes: Partial<Item> = {}): Item => ({
  view: 'public',
  ref: 'LF-0001',
  type: 'found',
  status: 'at_desk',
  category: 'electronics',
  campus: 'main',
  location: 'main_library',
  desk: 'desk1',
  date: '2026-01-14',
  title: 'Silver phone',
  description: null,
  reward: null,
  photo: null,
  walkIn: false,
  ...changes,
})

type Answer = (url: URL, init: RequestInit | undefined) => Response | Promise<Response> | undefined

export const failure = (status: number, code: string) => Response.json({ error: { code, fields: {} } }, { status })

/** Stands in for the API. `answer` handles what `/meta` does not. Returns the addresses asked for. */
export function fakeApi(answer: Answer) {
  const asked: string[] = []
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
    const url = new URL(input, 'http://app.test')
    asked.push(url.pathname + url.search)
    if (url.pathname === '/api/meta') return Promise.resolve(Response.json(meta))
    return Promise.resolve(answer(url, init) ?? failure(404, 'NOT_FOUND'))
  })
  return asked
}

export function renderApp(path: string) {
  const client = createQueryClient({ queries: { retry: false } })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}
