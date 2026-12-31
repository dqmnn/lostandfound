// The payment provider, seen from the app. Only the demo provider exists: no money moves.
// A real one (M-Pesa STK push in, B2C payout on release) is asynchronous, so a payment may
// stay `pending` and be confirmed later by a call to `lifecycle.confirmPayment`.

/** `key` names the payment. Every call with the same key must have its effect only once. */
export interface PaymentRequest {
  key: string
  amount: number
}

export interface PaymentProvider {
  startPayment(
    request: PaymentRequest & { payer: string },
  ): Promise<{ state: 'succeeded' | 'pending' | 'failed'; reference: string }>
  /** Gives the whole payment back to the payer. */
  refund(request: PaymentRequest): Promise<void>
  /** Pays out an escrowed payment. A finder of null is owed nothing. */
  release(request: PaymentRequest & { finder: string | null; finderShare: number }): Promise<void>
}

export const demoProvider: PaymentProvider = {
  startPayment: ({ key }) => Promise.resolve({ state: 'succeeded', reference: `demo-${key}` }),
  refund: () => Promise.resolve(),
  release: () => Promise.resolve(),
}
