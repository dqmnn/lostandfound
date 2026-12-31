// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { safeNext } from './next.ts'

describe('where to go after signing in', () => {
  it('is a path inside the app, with its query', () => {
    expect(safeNext('/report/found?lost=LF-0001')).toBe('/report/found?lost=LF-0001')
  })

  it.each([
    null,
    '',
    'https://evil.test/',
    '//evil.test/',
    '/\\evil.test',
    '/\t/evil.test',
    '/a/..//evil.test',
    '//[',
    'javascript:alert(1)',
    '/signin?next=/mine',
    '/register',
  ])('is Browse for %j', (value) => expect(safeNext(value)).toBe('/'))
})
