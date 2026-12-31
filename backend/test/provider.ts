// A payment provider that remembers what it was asked to do.
import type { PaymentProvider } from '../src/services/payments.ts'

export function spyProvider() {
  const spy = {
    charged: new Set<string>(),
    refunded: new Set<string>(),
    released: new Set<string>(),
    refunds: 0,
    state: 'succeeded' as 'succeeded' | 'pending' | 'failed',
    down: false,
    whilePaying: undefined as (() => PromiseLike<unknown>) | undefined,
    async startPayment({ key }: Parameters<PaymentProvider['startPayment']>[0]) {
      if (spy.state === 'succeeded') spy.charged.add(key)
      await spy.whilePaying?.()
      return { state: spy.state, reference: `spy-${key}` }
    },
    refund({ key }: Parameters<PaymentProvider['refund']>[0]) {
      if (spy.down) return Promise.reject(new Error('The provider is down (expected in this test)'))
      spy.refunds++
      spy.refunded.add(key)
      return Promise.resolve()
    },
    release({ key }: Parameters<PaymentProvider['release']>[0]) {
      if (spy.down) return Promise.reject(new Error('The provider is down (expected in this test)'))
      spy.released.add(key)
      return Promise.resolve()
    },
  }
  return spy
}
