import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { allPages, api } from './api.ts'
import { useToken } from './session.ts'
import type { Claim, Feed, Item, Meta, User } from './types.ts'

/** Campuses, desks and the rules the screens need. It changes rarely. */
export const useMeta = () =>
  useQuery({ queryKey: ['meta'], queryFn: ({ signal }) => api<Meta>('/meta', { signal }), staleTime: 5 * 60_000 })

/** The signed-in person, or undefined while unknown and for a visitor. */
export function useUser() {
  const token = useToken()
  return useQuery({
    queryKey: ['me', token],
    queryFn: ({ signal }) => api<User>('/auth/me', { signal }),
    enabled: token !== null,
    staleTime: 5 * 60_000,
  }).data
}

/**
 * The public feed for one set of search words and filters. Each set has its own place in the
 * cache, so an answer that arrives late can never replace the answer to a newer search.
 */
export function useFeed(query: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['feed', query],
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams(query)
      if (pageParam) params.set('cursor', pageParam)
      return api<Feed>(`/items?${params}`, { signal })
    },
    initialPageParam: '',
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
    // Coming back to the list shows it as it was, at once, so the scroll position holds.
    staleTime: 60_000,
    placeholderData: (previous) => previous,
  })
}

/** After a change, everything on screen is asked for again. */
export function useRefresh() {
  const client = useQueryClient()
  return useCallback(() => client.invalidateQueries(), [client])
}

export function useItem(ref: string, enabled = true) {
  const token = useToken()
  return useQuery({
    enabled,
    queryKey: ['item', ref, token],
    queryFn: ({ signal }) => api<Item>(`/items/${encodeURIComponent(ref)}`, { signal }),
  })
}

/** The person's claims, newest first. */
export function useMyClaims() {
  const token = useToken()
  return useQuery({
    queryKey: ['claims', token],
    queryFn: ({ signal }) => allPages<Claim>('/me/claims', signal),
    enabled: token !== null,
  })
}

/** An item the person reported, with what a finder stands to get from it. */
export type MyItem = Item & { earning: { status: string; amount: number } | null }

export function useMyItems() {
  const token = useToken()
  return useQuery({
    queryKey: ['my-items', token],
    queryFn: ({ signal }) => allPages<MyItem>('/me/items', signal),
    enabled: token !== null,
  })
}
