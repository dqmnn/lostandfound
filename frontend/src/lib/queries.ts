import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { allPages, api } from './api.ts'
import { useToken } from './session.ts'
import type { Claim, DeskClaim, Feed, Item, Meta, Notice, Stats, User } from './types.ts'

/** Campuses, desks and the rules the screens need. It changes rarely. */
export const useMeta = () =>
  useQuery({ queryKey: ['meta'], queryFn: ({ signal }) => api<Meta>('/meta', { signal }), staleTime: 5 * 60_000 })

/** The request for the signed-in person. */
export function useMe() {
  const token = useToken()
  return useQuery({
    queryKey: ['me', token],
    queryFn: ({ signal }) => api<User>('/auth/me', { signal }),
    enabled: token !== null,
    staleTime: 5 * 60_000,
  })
}

/** The signed-in person, or undefined while unknown and for a visitor. */
export const useUser = () => useMe().data

/** Every claim on a found item, for its desk. */
export function useDeskClaims(ref: string, enabled: boolean) {
  const token = useToken()
  return useQuery({
    queryKey: ['desk-claims', ref, token],
    queryFn: ({ signal }) => allPages<DeskClaim>(`/desk/items/${encodeURIComponent(ref)}/claims`, signal),
    enabled: enabled && token !== null,
  })
}

export function useStats() {
  const token = useToken()
  return useQuery({
    queryKey: ['stats', token],
    queryFn: ({ signal }) => api<Stats>('/admin/stats', { signal }),
    enabled: token !== null,
  })
}

export interface Page<Row> {
  items: Row[]
  nextCursor: string | null
}

/** One of the lists the API sends in pages. `refetchInterval` looks again while it is open. */
export function usePaged<Row>(path: string, params: Record<string, string> = {}, refetchInterval?: number) {
  const token = useToken()
  return useInfiniteQuery({
    queryKey: ['paged', path, params, token],
    queryFn: ({ pageParam, signal }) => {
      const search = new URLSearchParams(params)
      if (pageParam) search.set('cursor', pageParam)
      const query = search.toString()
      return api<Page<Row>>(query ? `${path}?${query}` : path, { signal })
    },
    initialPageParam: '',
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: token !== null,
    refetchInterval,
  })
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

/** Listed items that may answer one of the person's lost reports. */
export function useMyMatches() {
  const token = useToken()
  return useQuery({
    queryKey: ['matches', token],
    queryFn: ({ signal }) => allPages<{ lost: Item; matches: Item[] }>('/me/matches', signal),
    enabled: token !== null,
  })
}

export interface Notices {
  items: Notice[]
  nextCursor: string | null
  unread: number
}

/** How many notifications wait to be read, looked at again while the app is open. */
export function useUnread() {
  const token = useToken()
  return (
    useQuery({
      queryKey: ['notifications', token, 'unread'],
      queryFn: ({ signal }) => api<Notices>('/me/notifications', { signal }),
      enabled: token !== null,
      refetchInterval: 60_000,
    }).data?.unread ?? 0
  )
}

export function useNotices() {
  const token = useToken()
  return useInfiniteQuery({
    queryKey: ['notifications', token, 'list'],
    queryFn: ({ pageParam, signal }) =>
      api<Notices>(`/me/notifications${pageParam ? `?${new URLSearchParams({ cursor: pageParam })}` : ''}`, { signal }),
    initialPageParam: '',
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: token !== null,
  })
}
