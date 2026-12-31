// Shared by the browser tests: signing in through the API, and checking that pages fit.
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'
import { faults } from './faults.ts'

export async function session(request: APIRequestContext, path: 'demo' | 'register', data: unknown) {
  const answer = await request.post(`/api/auth/${path}`, { data })
  expect(answer.ok(), await answer.text()).toBe(true)
  const { token } = (await answer.json()) as { token: string }
  return { Authorization: `Bearer ${token}` }
}

export const useSession = (page: Page, { Authorization }: { Authorization: string }) =>
  page.addInitScript((token) => localStorage.setItem('token', token), Authorization.split(' ')[1])

const ready = async (page: Page, path: string) => {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: t.loading }), path).toHaveCount(0)
}

/** Each page is loaded once and then given each width, as when a window is resized. */
export async function fits(page: Page, paths: string[], widths = [360, 390, 768, 1280]) {
  for (const path of paths) {
    await page.setViewportSize({ width: widths[0]!, height: 800 })
    await page.goto(path)
    await ready(page, path)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 })
      expect(await faults(page), `${path} at ${width}`).toEqual({ sideways: false, small: [] })
    }
  }
}

/** Text twice the size, on the narrowest phone. */
export async function fitsLargeText(page: Page, paths: string[]) {
  await page.setViewportSize({ width: 360, height: 800 })
  for (const path of paths) {
    await page.goto(path)
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    await ready(page, path)
    expect((await faults(page)).sideways, `${path} with large text`).toBe(false)
  }
}
