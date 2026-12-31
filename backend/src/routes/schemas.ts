// What each route accepts. Unknown fields are dropped, so they cannot reach the database.
import { z } from 'zod'
import { auth, categoryKeys, lists, locationKeys, money, pickup, text, waivers } from '../config/rules.ts'
import { itemTypes, roles } from '../models/statuses.ts'

// Every free-text value starts here. MongoDB cannot search for a NUL character, so none is taken.
const string = () => z.string().refine((value) => !value.includes('\0'), 'NUL character')

const required = (max: number) => string().trim().min(1).max(max)
const optional = (max: number) => string().trim().max(max).optional()
const email = z.string().trim().toLowerCase().max(text.emailMax).pipe(z.email())
const password = string()
  .min(auth.passwordMin)
  .refine((value) => Buffer.byteLength(value) <= auth.passwordMaxBytes, 'too long')

export const registerBody = z.object({
  name: required(text.nameMax),
  email,
  password,
  phone: z
    .string()
    .trim()
    .max(text.phoneMax)
    .regex(/^\+?[\d ]{7,}$/)
    .optional(),
})

export const loginBody = z.object({ email, password: string().min(1).max(text.emailMax) })

export const demoBody = z.object({ role: z.enum(roles) })

const id = z.string().regex(/^[a-f\d]{24}$/)

export const foundBody = z.object({
  title: required(text.titleMax),
  category: z.enum(categoryKeys),
  location: z.enum(locationKeys),
  desk: required(text.nameMax),
  date: z.iso.date(),
  description: optional(text.descriptionMax),
  exactSpot: optional(text.spotMax),
  photoId: id.optional(),
})

export const lostBody = z.object({
  title: required(text.titleMax),
  category: z.enum(categoryKeys),
  campus: required(text.nameMax),
  location: z.enum(locationKeys),
  date: z.iso.date(),
  reward: z.int().max(money.maxReward),
  description: optional(text.descriptionMax),
  photoId: id.optional(),
  details: z.object({
    contents: optional(text.detailMax),
    marks: required(text.detailMax),
    lastSpot: optional(text.spotMax),
  }),
})

const waiver = z.object({ reason: z.enum(waivers.reasons), note: optional(text.reasonMax) }).optional()

/** A claim names one of the person's lost reports, or writes one. */
export const claimBody = z.union([
  z.strictObject({ lostRef: required(text.nameMax), waiver }),
  // The category is the found item's.
  z.strictObject({ lostReport: lostBody.omit({ category: true }), waiver }),
])

/** The photo the desk takes. */
export const checkInBody = z.object({ privateMarks: required(text.detailMax), photoId: id })

export const pickupBody = z.object({
  ref: required(text.nameMax),
  code: z.string().regex(new RegExp(`^\\d{${pickup.codeDigits}}$`)),
})

export const approveBody = z.object({ waiver }).prefault({})

export const walkInBody = foundBody.extend(checkInBody.shape)

export const moveBody = z.object({ desk: id })

export const resolveBody = z.object({ resolution: z.enum(['refund', 'dismiss']), note: required(text.reasonMax) })

export const userChangeBody = z.strictObject({
  role: z.enum(roles).optional(),
  desk: id.optional(),
  banned: z.boolean().optional(),
})

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const deskFields = z.object({
  name: required(text.nameMax),
  place: required(text.spotMax),
  hours: z
    .object({
      /** 1 is Monday. */
      days: z.array(z.int().min(1).max(7)).min(1).max(7),
      open: clock,
      close: clock,
    })
    .refine((hours) => hours.open < hours.close, 'closes before it opens'),
})

export const deskBody = deskFields.extend({ campus: required(text.nameMax) })

export const deskChangeBody = deskFields.partial()

export const readBody = z.object({ ids: z.array(id).max(lists.pageSize).optional() }).prefault({})

export const reasonBody = z.object({ reason: required(text.reasonMax) })

const cursor = optional(text.nameMax)

export const feedQuery = z.object({
  type: z.enum(itemTypes).optional(),
  campus: optional(text.nameMax),
  category: z.enum(categoryKeys).optional(),
  location: z.enum(locationKeys).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  q: optional(text.searchMax),
  cursor,
})

export const pageQuery = z.object({ cursor })

export const usersQuery = z.object({ q: optional(text.searchMax), cursor })

export const queueQuery = z.object({
  view: z.enum(['incoming', 'claims', 'pickup', 'shelf', 'disposal']).default('incoming'),
  /** Admins only: one desk instead of all. */
  desk: id.optional(),
  cursor,
})

export const anyBody = z.record(z.string(), z.unknown())
