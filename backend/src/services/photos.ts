// Stores photos and decides who may see one. A photo somebody may not see is, to them, not there.
import type { ClientSession, Types } from 'mongoose'
import { photos } from '../config/rules.ts'
import { AppError } from '../errors.ts'
import { Claim } from '../models/Claim.ts'
import { Item, type ItemDoc } from '../models/Item.ts'
import { Photo } from '../models/Photo.ts'
import type { UserDoc } from '../models/User.ts'
import { audienceOf, listedStatus } from './access.ts'

const startsWith = (data: Buffer, bytes: number[] | string, at = 0) =>
  data.subarray(at, at + bytes.length).equals(Buffer.from(bytes as string))

/** What the file is, whatever its name or header says. */
function typeOf(data: Buffer) {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (startsWith(data, 'RIFF') && startsWith(data, 'WEBP', 8)) return 'image/webp'
  return null
}

/** Adds up the sizes from their index, without reading any photo. */
async function storedBytes() {
  const [total] = await Photo.aggregate<{ bytes: number }>([
    { $match: { size: { $gte: 0 } } },
    { $group: { _id: null, bytes: { $sum: '$size' } } },
  ])
  return total?.bytes ?? 0
}

/** Keeps an upload that nothing uses yet. Only a few of those are kept for each person. */
export async function savePhoto(user: UserDoc, data: unknown) {
  const type = Buffer.isBuffer(data) ? typeOf(data) : null
  if (!Buffer.isBuffer(data) || !type) throw new AppError(415, 'UNSUPPORTED_PHOTO')
  if ((await storedBytes()) + data.length > photos.maxStoredBytes) throw new AppError(507, 'STORAGE_FULL')
  const photo = await Photo.create({ owner: user._id, type, data, size: data.length })

  const older = await Photo.find({ owner: user._id, item: null }, '_id')
    .sort({ createdAt: -1, _id: -1 })
    .skip(photos.maxUnattached)
  await Photo.deleteMany({ _id: { $in: older.map((each) => each._id) }, item: null })
  return photo
}

/** A person may use only what they uploaded, and only once. */
export async function attachPhoto(
  session: ClientSession,
  user: UserDoc,
  photo: Types.ObjectId,
  item: Types.ObjectId,
) {
  const attached = await Photo.updateOne({ _id: photo, owner: user._id, item: null }, { item }, { session })
  if (!attached.matchedCount) throw new AppError(400, 'VALIDATION', { photoId: 'unavailable' })
}

/** A replaced photo is no longer anything's photo, and goes with the other unused uploads. */
export async function detachPhoto(session: ClientSession, photo: Types.ObjectId | null | undefined) {
  if (photo) await Photo.updateOne({ _id: photo }, { item: null }, { session })
}

export async function removeUnusedPhotos(now: Date) {
  const before = new Date(now.getTime() - photos.unusedHours * 3_600_000)
  await Photo.deleteMany({ item: null, createdAt: { $lte: before } })
}

/**
 * The desk that decides a claim sees the lost report behind it, photo included,
 * unless the person has an interest in that item.
 */
async function decidesOn(user: UserDoc, lost: ItemDoc) {
  if (user.role === 'user') return false
  const claims = await Claim.find({ lostItem: lost._id })
  const found = await Item.find({ _id: { $in: claims.map((claim) => claim.item) } })
  if (await Claim.exists({ item: { $in: found.map((item) => item._id) }, claimant: user._id })) return false
  return (
    user.role === 'admin' ||
    found.some((item) => user.desk?.equals(item.desk) && !item.reporter?.equals(user._id))
  )
}

/** `open` means anyone may see it; `private` means this person may. */
async function accessTo(user: UserDoc | undefined, item: ItemDoc): Promise<'open' | 'private' | null> {
  const idCard = item.category === 'id_card'
  if (!idCard && item.status === listedStatus[item.type]) return 'open'
  if (!user) return null
  if (item.reporter?.equals(user._id)) return 'private'
  if (item.type === 'lost') return (await decidesOn(user, item)) ? 'private' : null

  const audience = await audienceOf(user, item)
  if (audience === 'staff' || audience === 'admin') return 'private'
  // Someone who claimed it saw the photo while it was public, unless it is an ID card.
  return !idCard && (await Claim.exists({ item: item._id, claimant: user._id })) ? 'private' : null
}

export async function photoFor(user: UserDoc | undefined, id: string) {
  const photo = await Photo.findById(id)
  const item = photo?.item && (await Item.findById(photo.item))
  let access: 'open' | 'private' | null = null
  if (item) access = await accessTo(user, item)
  else if (photo && user && photo.owner.equals(user._id)) access = 'private'
  if (!photo || !access) throw new AppError(404, 'NOT_FOUND')
  return { photo, open: access === 'open' }
}
