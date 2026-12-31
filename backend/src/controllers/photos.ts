import type { RequestHandler } from 'express'
import { Types } from 'mongoose'
import { AppError } from '../errors.ts'
import { currentUser } from '../middleware/auth.ts'
import { photoFor, savePhoto } from '../services/photos.ts'

/** The body is the image itself. */
export const uploadPhoto: RequestHandler = async (req, res) => {
  const photo = await savePhoto(currentUser(res.locals)!, req.body)
  res.status(201).json({ id: photo.id })
}

export const getPhoto: RequestHandler<{ id: string }> = async (req, res) => {
  const { id } = req.params
  if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'NOT_FOUND')
  const { photo, open } = await photoFor(currentUser(res.locals), id)
  res.set({
    'Content-Type': photo.type,
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff',
    // Checked again each time, because a photo can stop being public.
    'Cache-Control': open ? 'public, no-cache' : 'private, no-store',
    Vary: 'Authorization',
    // The web app may be on another origin than the API.
    'Cross-Origin-Resource-Policy': 'cross-origin',
  })
  res.send(Buffer.from(photo.data))
}
