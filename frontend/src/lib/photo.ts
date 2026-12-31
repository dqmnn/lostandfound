import { useQuery } from '@tanstack/react-query'
import { ApiError, baseUrl } from './api.ts'
import { useToken } from './session.ts'

export const photoUrl = (id: string) => `${baseUrl}/photos/${id}`

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new ApiError(0, 'NETWORK'))
    reader.readAsDataURL(blob)
  })

/**
 * The address to show a photo from. A public one is used as it is. A private one needs the
 * token, which an `img` cannot send, so it is fetched and held in memory.
 */
export function usePhoto(id: string | null, isPrivate: boolean): string | null {
  const token = useToken()
  const fetched = useQuery({
    queryKey: ['photo', id, token],
    queryFn: async ({ signal }) => {
      const response = await fetch(photoUrl(id!), { headers: { Authorization: `Bearer ${token}` }, signal })
      if (!response.ok) throw new ApiError(response.status, 'NOT_FOUND')
      return asDataUrl(await response.blob())
    },
    enabled: isPrivate && id !== null && token !== null,
    staleTime: Infinity,
  })

  if (!id) return null
  return isPrivate ? (fetched.data ?? null) : photoUrl(id)
}
