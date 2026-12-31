// Where the pickup code comes from. On its own, because it replaces part of node:crypto.
import type * as Crypto from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { newPickupCode } from '../src/services/lifecycle.ts'

vi.mock('node:crypto', async (original) => ({
  ...(await original<typeof Crypto>()),
  randomInt: vi.fn(() => 42),
}))

describe('a pickup code', () => {
  it('is drawn from the cryptographic source, keeping leading zeros', () => {
    const chance = vi.spyOn(Math, 'random')

    expect(newPickupCode()).toBe('000042')
    expect(chance).not.toHaveBeenCalled()
  })
})
