// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { hold, readReference, steady } from './desk.ts'

const format = { prefix: 'LF', digits: 4 }

describe('a typed reference', () => {
  it.each(['LF-0012', 'lf-12', ' 12 ', 'lf 0012', '0012'])('reads %j', (text) =>
    expect(readReference(text, format)).toBe('LF-0012'),
  )

  it.each(['', 'LF-', 'abc', '12a', 'XY-12', '0'])('refuses %j', (text) =>
    expect(readReference(text, format)).toBeNull(),
  )
})

const row = (ref: string, date: string) => ({ ref, date })
const [a, b, c, d] = [row('a', '2026-01-04'), row('b', '2026-01-03'), row('c', '2026-01-02'), row('d', '2026-01-01')]
const seen = (held: ReturnType<typeof steady<typeof a>>) =>
  held.map(({ row, gone, added }) => `${row.ref}${gone ? ' gone' : ''}${added ? ' new' : ''}`)

describe('a list that is looked at again while open', () => {
  it('keeps every row in its place, marks what left and puts what arrived last', () => {
    expect(seen(steady(hold([b, c]), [a, c], false))).toEqual(['b gone', 'c', 'a new'])
  })

  it('does not call a row gone that was pushed onto the next page', () => {
    expect(seen(steady(hold([b, c]), [a, b], true))).toEqual(['b', 'c', 'a new'])
  })

  it('does not call a further page news', () => {
    expect(seen(steady(hold([a, b]), [a, b, c, d], false))).toEqual(['a', 'b', 'c', 'd'])
  })
})
