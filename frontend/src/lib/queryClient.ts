import { QueryClient, type DefaultOptions } from '@tanstack/react-query'
import { onSessionChange } from './session.ts'

/** What anyone may see, which is kept when the person changes. */
const shared = ['meta', 'feed']

/** A cache that drops everything private as soon as someone signs in or out. */
export function createQueryClient(defaultOptions: DefaultOptions) {
  const client = new QueryClient({ defaultOptions })
  onSessionChange(() => {
    client.removeQueries({ predicate: (query) => !shared.includes(query.queryKey[0] as string) })
    client.getMutationCache().clear()
  })
  return client
}
