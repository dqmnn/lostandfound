// @vitest-environment node
// The build checks the names and types of the Swahili lines. This checks what the types cannot.
import { describe, expect, it } from 'vitest'
import { en } from './en.ts'
import { sw } from './sw.ts'

/** Names, marks and lines that are only values put side by side. */
const sameInBoth = [
  'appName',
  'pageTitle',
  'dates.dayAndTime',
  'money.kes',
  'item.placeAndDate',
  'item.deskAt',
  'item.tabTitle',
  'admin.users.worksAt',
]

type Line = string | ((...args: unknown[]) => string)

function lines(dictionary: object, path = ''): [string, Line][] {
  return Object.entries(dictionary as Record<string, Line | object>).flatMap(([key, value]) =>
    typeof value === 'object' ? lines(value, `${path}${key}.`) : [[`${path}${key}`, value] as [string, Line]],
  )
}

const english = lines(en)
const swahili = new Map(lines(sw))

/** Values that cannot be mistaken for words, one for each argument. The facts of `next` are an object. */
function argumentsFor(path: string, numbers: boolean) {
  if (path.startsWith('next.')) return [{ desk: 'Qdesk', by: 'Qday' }]
  return numbers ? [71, 72, 73] : ['Qfirst', 'Qsecond', 'Qthird']
}

const valuesIn = (args: unknown[]) =>
  args.flatMap((arg) => (typeof arg === 'object' && arg ? Object.values(arg as Record<string, unknown>) : [arg])).map(String)

describe('the Swahili dictionary', () => {
  it('has the same lines as the English one, taking the same arguments', () => {
    const shape = (all: Iterable<[string, Line]>) =>
      [...all].map(([path, line]) => `${path} ${typeof line === 'function' ? line.length : 'text'}`).sort()

    expect(shape(swahili)).toEqual(shape(english))
  })

  it('has no empty line, and none left in English', () => {
    const same = english.filter(([path, line]) => {
      const other = swahili.get(path)!
      if (typeof line === 'string') return other === line
      const args = argumentsFor(path, false)
      return (other as typeof line)(...args) === line(...args)
    })

    expect([...swahili].filter(([, line]) => line === '')).toEqual([])
    expect(same.map(([path]) => path).sort()).toEqual([...sameInBoth].sort())
  })

  it('keeps every value that the English sentence has, for one and for many', () => {
    const lost: string[] = []
    for (const [path, line] of english) {
      if (typeof line === 'string') continue
      for (const args of [argumentsFor(path, false), argumentsFor(path, true), [1, 1, 1]]) {
        const said = line(...args)
        const translated = (swahili.get(path) as typeof line)(...args)
        for (const value of valuesIn(args)) {
          if (said.includes(value) && !translated.includes(value)) lost.push(`${path}: ${value} in "${translated}"`)
        }
      }
    }

    expect(lost).toEqual([])
  })
})
