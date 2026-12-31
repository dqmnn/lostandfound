// A photo chosen on the device: made small in the browser, shown, and uploaded when the form is sent.
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from './api.ts'
import { errorMessage } from './errors.ts'
import { FieldError } from './form.ts'
import type { Meta } from './types.ts'

/**
 * Draws the picture again, no larger than the API keeps, as a JPEG under the size limit.
 * Drawing it again also leaves behind where and when it was taken.
 */
export async function shrinkPhoto(file: Blob, { photoMaxDimension, photoMaxBytes }: Meta['limits']): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new ApiError(415, 'UNSUPPORTED_PHOTO')
  })
  try {
    let side = photoMaxDimension
    let quality = 0.85
    while (side >= 200) {
      const scale = Math.min(1, side / Math.max(picture.width, picture.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(picture.width * scale))
      canvas.height = Math.max(1, Math.round(picture.height * scale))
      const context = canvas.getContext('2d')!
      // A JPEG has no transparency, which would otherwise turn black.
      context.fillStyle = 'white'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(picture, 0, 0, canvas.width, canvas.height)
      const made = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (made && made.size <= photoMaxBytes) return made
      if (quality > 0.6) quality -= 0.15
      else side = Math.round(side * 0.75)
    }
    throw new ApiError(413, 'PAYLOAD_TOO_LARGE')
  } finally {
    picture.close()
  }
}

export function usePhotoUpload(limits: Meta['limits']) {
  const [picked, setPicked] = useState<{ blob: Blob; url: string } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  // What is being made ready, so that sending waits for it.
  const ready = useRef<Promise<Blob | null>>(Promise.resolve(null))
  /** Uploaded already, so that sending the form again does not upload it twice. */
  const uploaded = useRef<{ blob: Blob; id: string } | null>(null)

  useEffect(() => {
    return picked ? () => URL.revokeObjectURL(picked.url) : undefined
  }, [picked])

  const pick = useCallback(
    (file: File | undefined) => {
      if (!file) return
      setProblem(null)
      setWorking(true)
      const next = shrinkPhoto(file, limits)
      const mine = next.catch(() => null)
      ready.current = mine
      // Another photo, or none, may be chosen before this one is ready. Then it is not shown.
      const wanted = () => ready.current === mine
      next
        .then((blob) => {
          if (wanted()) setPicked({ blob, url: URL.createObjectURL(blob) })
        })
        .catch((error: unknown) => {
          if (!wanted()) return
          setPicked(null)
          setProblem(errorMessage(error))
        })
        .finally(() => {
          if (wanted()) setWorking(false)
        })
    },
    [limits],
  )

  const remove = useCallback(() => {
    ready.current = Promise.resolve(null)
    setPicked(null)
    setProblem(null)
    setWorking(false)
  }, [])

  /** The id to send with the report, or undefined without a photo. */
  const upload = useCallback(async () => {
    const blob = await ready.current
    if (!blob) return undefined
    if (uploaded.current?.blob === blob) return uploaded.current.id
    try {
      const { id } = await api<{ id: string }>('/photos', { method: 'POST', body: blob })
      uploaded.current = { blob, id }
      return id
    } catch (error) {
      throw new FieldError('photo', errorMessage(error))
    }
  }, [])

  /** The API would not take the uploaded one, so the next send uploads afresh. */
  const forget = useCallback(() => void (uploaded.current = null), [])

  return { url: picked?.url ?? null, problem, working, pick, remove, upload, forget }
}

export type PhotoUpload = ReturnType<typeof usePhotoUpload>
