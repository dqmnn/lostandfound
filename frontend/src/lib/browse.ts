// The search and filters of Browse, which live in the address so that they can be shared.
import { categories, locationKeys, type ItemType, type Meta } from './types.ts'

export interface Filters {
  type: ItemType
  /** A campus key, or `all`. */
  campus: string
  q: string
  category: string
  location: string
  from: string
  to: string
}

/** What the filter sheet chooses. */
export type Narrowing = Pick<Filters, 'category' | 'location' | 'from' | 'to'>

export const noNarrowing: Narrowing = { category: '', location: '', from: '', to: '' }

const key = 'campus'

export function rememberedCampus(): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function rememberCampus(campus: string) {
  try {
    localStorage.setItem(key, campus)
  } catch {
    // Then it is chosen again next time.
  }
}

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

/** Reads the address. What the API would refuse, from a mistyped link, is left out. */
export function readFilters(params: URLSearchParams, meta: Meta): Filters {
  const known = (campus: string | null) =>
    campus !== null && (campus === 'all' || meta.campuses.some((each) => each.key === campus))
  const asked = params.get('campus')
  const remembered = rememberedCampus()
  const one = (name: string, allowed: readonly string[]) => {
    const value = params.get(name) ?? ''
    return allowed.includes(value) ? value : ''
  }
  const day = (name: string) => {
    const value = params.get(name) ?? ''
    return isDay(value) ? value : ''
  }
  return {
    type: params.get('type') === 'lost' ? 'lost' : 'found',
    campus: known(asked) ? asked! : known(remembered) ? remembered! : (meta.campuses[0]?.key ?? 'all'),
    q: (params.get('q') ?? '').replaceAll('\0', '').trim().slice(0, meta.limits.text.searchMax),
    category: one('category', categories),
    location: one('location', locationKeys),
    from: day('from'),
    to: day('to'),
  }
}

/** The query of `GET /items`. */
export function feedQuery(filters: Filters): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(filters) as [string, string][]) {
    if (value && !(name === 'campus' && value === 'all')) query.set(name, value)
  }
  return query.toString()
}
