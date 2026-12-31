// @vitest-environment node
// The web app keeps its own lists, so they are checked against the API's.
import { describe, expect, it } from 'vitest'
import { categoryKeys, locationKeys as apiLocations } from '../../../../backend/src/config/rules.ts'
import { notificationTypes } from '../../../../backend/src/models/Notification.ts'
import { itemStatuses as apiStatuses } from '../../../../backend/src/models/statuses.ts'
import { categories, itemStatuses, locationKeys } from '../types.ts'
import { en } from './en.ts'

const sources = import.meta.glob<string>('../../../../backend/src/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
})

describe('the dictionary', () => {
  it('has words for every category, place and status the API has', () => {
    expect([...categories]).toEqual(categoryKeys)
    expect([...locationKeys]).toEqual([...apiLocations])
    expect([...itemStatuses].sort()).toEqual([...apiStatuses].sort())
    expect(Object.keys(en.notifications.types)).toEqual([...notificationTypes])
  })

  it('has words for every action the activity list can hold', () => {
    const actions = Object.values(sources).flatMap((source) =>
      [...source.matchAll(/audit\(session, '([a-z_]+)'/g)].map((match) => match[1]!),
    )

    expect(actions.length).toBeGreaterThan(20)
    expect(actions.filter((action) => !(action in en.admin.audit.actions))).toEqual([])
  })

  it('has a message for every error code the API sends', () => {
    const codes = Object.values(sources).flatMap((source) =>
      [...source.matchAll(/(?:AppError\(\d+, |code: |\? )'([A-Z]+(?:_[A-Z]+)*)'/g)].map((match) => match[1]!),
    )

    expect(codes.length).toBeGreaterThan(30)
    expect(codes.filter((code) => !(code in en.errors))).toEqual([])
  })
})
