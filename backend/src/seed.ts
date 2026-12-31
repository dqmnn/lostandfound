// The demo's data: every status is in it, with dates that count back from today. All people,
// numbers and things are made up. The three demo accounts can do the whole flow in one sitting.
import { randomBytes } from 'node:crypto'
import { Types } from 'mongoose'
import { categories, locationKeys, time, type Category, type LocationKey } from './config/rules.ts'
import { AuditLog } from './models/AuditLog.ts'
import { Campus } from './models/Campus.ts'
import { Claim } from './models/Claim.ts'
import { nextReference } from './models/Counter.ts'
import { Desk } from './models/Desk.ts'
import { Item } from './models/Item.ts'
import { Notification, type NotificationType } from './models/Notification.ts'
import { Photo } from './models/Photo.ts'
import { SeedMark } from './models/SeedMark.ts'
import { Transaction } from './models/Transaction.ts'
import { User } from './models/User.ts'
import {
  openClaimStatuses,
  roles,
  type ClaimStatus,
  type ItemStatus,
  type TransactionStatus,
} from './models/statuses.ts'
import { seedPhoto, type SeedPicture } from './seedPhotos.ts'
import { hashPassword } from './services/accounts.ts'
import { hasData } from './services/demo.ts'
import { newPickupCode } from './services/lifecycle.ts'
import { splitReward } from './services/money.ts'
import { campusDay } from './services/reports.ts'

const campuses: { key: string; name: string; locations: LocationKey[] }[] = [
  { key: 'main', name: 'Main campus', locations: [...locationKeys] },
  {
    key: 'town',
    name: 'Town campus',
    locations: ['main_library', 'cafeteria', 'admin_block', 'lecture_hall', 'parking_lot', 'other'],
  },
]

const weekdays = { days: [1, 2, 3, 4, 5], open: '08:00', close: '17:00' }
const desks = [
  { campus: 'main', name: 'Library Desk', place: 'Main Library, ground floor', hours: weekdays },
  { campus: 'main', name: 'Student Centre Desk', place: 'Student Centre, reception', hours: weekdays },
  { campus: 'town', name: 'Town Campus Desk', place: 'Admin Block, front office', hours: weekdays },
]

const demoNames = { user: 'Demo Student', staff: 'Demo Staff', admin: 'Demo Admin' }
const others = ['Amani K.', 'Baraka M.', 'Chebet W.', 'Daudi N.', 'Esther A.']

type Id = Types.ObjectId

interface Found {
  title: string
  category: Category
  status: ItemStatus
  location: LocationKey
  /** Null for a walk-in. */
  by: Id | null
  /** How long ago it was found. */
  days: number
  /** How long ago the desk listed it; absent while it has not been handed in. */
  listed?: number
  desk?: number
  /** Taken by the desk when it lists the item. */
  picture?: SeedPicture
  privateMarks?: string
}

interface Claimed {
  by: Id
  status: ClaimStatus
  /** How long ago the claim was made. */
  days: number
  payment?: TransactionStatus
  /** The reward as a multiple of the category's minimum. */
  times?: number
  lostTitle?: string
  marks?: string
  /** How long ago the lost report was made, if not when the item was lost. */
  reportedDays?: number
  waiverRequest?: { reason: 'id_card' | 'hardship'; note: string }
  paidDays?: number
}

export async function seedDemoData(now = new Date()): Promise<void> {
  if (await hasData()) throw new Error('The database already has data, so it was not seeded.')
  // Written first, so that a seed that stops halfway can still be cleared and run again.
  await SeedMark.updateOne({ _id: 'demo' }, { day: campusDay(now) }, { upsert: true })

  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000)
  const hoursAhead = (hours: number) => new Date(now.getTime() + hours * 3_600_000)
  const dayAgo = (days: number) => new Date(`${campusDay(ago(days))}T00:00:00Z`)

  await Campus.create(campuses)
  const [library, centre, town] = await Desk.create(desks)
  const deskIds = [library!, centre!, town!]

  // Accounts are entered with one tap, or not at all. Nobody knows these passwords.
  const passwordHash = await hashPassword(randomBytes(32).toString('base64url'))
  const [student, staff, admin] = await User.create(
    roles.map((role) => ({
      name: demoNames[role],
      email: `${role}@demo.test`,
      passwordHash,
      role,
      desk: role === 'staff' ? library!._id : null,
      demo: true,
    })),
    { ordered: true },
  )
  const people = await User.create(
    others.map((name, index) => ({
      name,
      email: `${name.split(' ')[0]!.toLowerCase()}@demo.test`,
      phone: `+254 700 000 00${index + 1}`,
      passwordHash,
    })),
    { ordered: true },
  )
  const [amani, baraka, chebet, daudi, esther] = people.map((each) => each._id)
  const me = student!._id

  async function photograph(name: SeedPicture, owner: Id, item: Id) {
    const data = seedPhoto(name)
    const photo = await Photo.create({ owner, item, type: 'image/webp', data, size: data.length })
    await Item.updateOne({ _id: item }, { photo: photo._id })
  }

  const record = (action: string, actor: Id | null, item: Id, claim: Id | null, at: Date, reason?: string) =>
    AuditLog.create({ action, actor, item, claim, reason, createdAt: at })

  const tell = (user: Id, type: NotificationType, item: Id, claim: Id | null, days: number) =>
    Notification.create({ user, type, item, claim, createdAt: ago(days) })

  async function found(details: Found) {
    const { title, category, status, location, by, days, listed, desk = 0, picture, privateMarks = 'A small ink mark on the underside' } = details
    const held = deskIds[desk]!
    const item = await Item.create({
      ref: await nextReference(),
      type: 'found',
      status,
      reporter: by,
      loggedBy: by ? null : staff!._id,
      category,
      campus: held.campus,
      location,
      desk: held._id,
      title,
      description: 'Handed in by a passer-by.',
      date: dayAgo(days),
      exactSpot: 'On a bench by the entrance',
      privateMarks: listed === undefined ? '' : privateMarks,
      listedAt: listed === undefined ? null : ago(listed),
      expiresAt: status === 'reported' ? hoursAhead(time.reportExpiryHours - days * 24 - 6) : null,
      createdAt: ago(days),
    })
    await record('report_found', by ?? staff!._id, item._id, null, ago(days))
    if (listed !== undefined) {
      if (picture) await photograph(picture, staff!._id, item._id)
      await record(by ? 'item_checked_in' : 'walk_in_logged', staff!._id, item._id, null, ago(listed))
    }
    return item
  }

  async function lost(
    title: string,
    category: Category,
    by: Id,
    status: ItemStatus,
    location: LocationKey,
    days: number,
    reward: number,
    marks = 'My initials are written inside',
    campus = 'main',
    reportedDays = days,
  ) {
    const item = await Item.create({
      ref: await nextReference(),
      type: 'lost',
      status,
      reporter: by,
      category,
      campus,
      location,
      title,
      description: 'Please hand it to any desk if you see it.',
      date: dayAgo(days),
      details: { contents: '', marks, lastSpot: 'Near where I was sitting' },
      reward,
      createdAt: ago(reportedDays),
    })
    await record('report_lost', by, item._id, null, ago(reportedDays))
    return item
  }

  const slots = new Map<string, number>()

  /** A claim with its lost report and payment, in states that agree with each other. */
  async function claim(item: Awaited<ReturnType<typeof found>>, details: Claimed) {
    const { by, status, days, times = 1, paidDays = days } = details
    const open = openClaimStatuses.includes(status)
    const report = await lost(
      details.lostTitle ?? item.title,
      item.category,
      by,
      open ? 'matched' : status === 'collected' ? 'returned' : 'searching',
      item.location,
      // Lost a little before it was found.
      Math.round((now.getTime() - item.date.getTime()) / 86_400_000),
      categories[item.category].minReward * times,
      details.marks,
      item.campus,
      details.reportedDays,
    )
    const slot = slots.get(by.toString()) ?? 0
    if (open) slots.set(by.toString(), slot + 1)

    const decided = status !== 'pending' && status !== 'withdrawn'
    const paid = ['paid', 'collected', 'refunded'].includes(status)
    const made = await Claim.create({
      item: item._id,
      claimant: by,
      lostItem: report._id,
      status,
      slot,
      waiverRequest: details.waiverRequest,
      decidedBy: decided ? staff!._id : null,
      decidedAt: decided ? ago(days) : null,
      rejectReason: status === 'rejected' ? 'The marks described do not match the item' : null,
      expiresAt: status === 'approved' ? hoursAhead(time.approvalExpiryHours - 3) : null,
      paidAt: paid ? ago(paidDays) : null,
      pickupCode: status === 'paid' ? newPickupCode() : null,
      dispute:
        details.payment === 'disputed'
          ? { reason: 'The desk showed me a different pair from the photo', openedAt: ago(0.2) }
          : null,
      createdAt: ago(days),
    })
    await record('claim_created', by, item._id, made._id, ago(days))
    if (decided) {
      const action = status === 'rejected' ? 'claim_rejected' : 'claim_approved'
      await record(action, staff!._id, item._id, made._id, ago(days))
    }

    const payment =
      details.payment ??
      (
        {
          approved: 'awaiting_payment',
          paid: 'escrowed',
          collected: 'released',
          refunded: 'refunded',
          expired: 'cancelled',
        } as Partial<Record<ClaimStatus, TransactionStatus>>
      )[status]
    if (payment) {
      await Transaction.create({
        claim: made._id,
        item: item._id,
        desk: item.desk!,
        payer: by,
        finder: item.reporter,
        status: payment,
        ...splitReward(report.reward!, item.reporter !== null),
        providerRef: paid ? `demo-${made._id.toString()}` : null,
        createdAt: ago(days),
      })
    }
    return made
  }

  // Waiting to be handed in at the Library Desk.
  await found({ title: 'Grey Casio calculator', category: 'stationery', status: 'reported', location: 'lecture_hall', by: amani!, days: 0 })
  await found({ title: 'Keys on a red lanyard', category: 'accessories', status: 'reported', location: 'cafeteria', by: baraka!, days: 0 })

  // Claims for the desk to decide.
  const charger = await found({ title: 'Black HP laptop charger', picture: 'laptop-charger', category: 'light_electronics', status: 'at_desk', location: 'science_block', by: chebet!, days: 4, listed: 3, privateMarks: 'White tape near the plug, with a D in blue pen' })
  const chargerClaim = await claim(charger, { by: daudi!, status: 'pending', days: 2, times: 2, lostTitle: 'HP charger', marks: 'White tape by the plug. I wrote a D on it' })
  // A second claimant, who reported it lost only after it was listed.
  await claim(charger, { by: amani!, status: 'pending', days: 1, times: 1, lostTitle: 'Laptop charger', marks: 'No marks, it looks new', reportedDays: 1 })
  await tell(staff!._id, 'claim_received', charger._id, chargerClaim._id, 2)
  const card = await found({ title: 'Student ID card', picture: 'id-card', category: 'id_card', status: 'at_desk', location: 'main_library', by: amani!, days: 3, listed: 2 })
  await claim(card, { by: esther!, status: 'pending', days: 1, waiverRequest: { reason: 'id_card', note: 'It is my own student card' } })

  // Listed and unclaimed. The first answers the student's lost report.
  const bottle = await found({ title: 'Blue steel water bottle', picture: 'water-bottle', category: 'other', status: 'at_desk', location: 'sports_complex', by: esther!, days: 2, listed: 1 })
  await lost('Blue water bottle', 'other', me, 'searching', 'sports_complex', 2, categories.other.minReward * 3, 'A sticker of a giraffe near the base')
  await tell(me, 'match_found', bottle._id, null, 1)
  await found({ title: 'Green knitted sweater', picture: 'sweater', category: 'clothing', status: 'at_desk', location: 'student_centre', by: null, days: time.disposalAfterDays + 32, listed: time.disposalAfterDays + 30 })
  await found({ title: 'Grey hoodie', picture: 'hoodie', category: 'clothing', status: 'at_desk', location: 'lecture_hall', by: null, days: 6, listed: 5, desk: 2 })
  await found({ title: 'Brown sports bag', picture: 'sports-bag', category: 'other', status: 'at_desk', location: 'sports_complex', by: daudi!, days: 8, listed: 7, desk: 1 })
  await found({ title: 'Steel thermos flask', category: 'other', status: 'reported', location: 'cafeteria', by: chebet!, days: 0, desk: 2 })

  // Approved: the student has a reward to pay, then a code to show.
  const phone = await found({ title: 'Silver Samsung phone', picture: 'phone', category: 'electronics', status: 'reserved', location: 'cafeteria', by: baraka!, days: 3, listed: 2 })
  const phoneClaim = await claim(phone, { by: me, status: 'approved', days: 0.1, times: 2 })
  await tell(me, 'claim_approved', phone._id, phoneClaim._id, 0.1)

  // Paid and waiting. The student's own, and one the student found and will be paid for.
  const notes = await found({ title: 'Chemistry notes folder', picture: 'notes-folder', category: 'books', status: 'ready_for_pickup', location: 'science_block', by: daudi!, days: 4, listed: 3 })
  const notesClaim = await claim(notes, { by: me, status: 'paid', days: 1 })
  await tell(staff!._id, 'claim_paid', notes._id, notesClaim._id, 1)
  const wallet = await found({ title: 'Black leather wallet', picture: 'wallet', category: 'accessories', status: 'ready_for_pickup', location: 'admin_block', by: me, days: 5, listed: 4 })
  await claim(wallet, { by: chebet!, status: 'paid', days: 1, times: 2 })
  // Not collected for a long time, and disputed.
  const umbrella = await found({ title: 'Black folding umbrella', picture: 'folding-umbrella', category: 'other', status: 'ready_for_pickup', location: 'parking_lot', by: amani!, days: 26, listed: 25 })
  await claim(umbrella, { by: daudi!, status: 'paid', days: 21, paidDays: time.collectionFlagDays + 6 })
  const earbuds = await found({ title: 'White wireless earbuds', picture: 'earbuds', category: 'electronics', status: 'ready_for_pickup', location: 'main_library', by: esther!, days: 6, listed: 5 })
  const disputed = await claim(earbuds, { by: amani!, status: 'paid', days: 2, payment: 'disputed' })
  await tell(admin!._id, 'dispute_opened', earbuds._id, disputed._id, 0.2)

  // History: returned, refunded, and claims that came to nothing.
  const backpack = await found({ title: 'Red backpack', picture: 'backpack', category: 'accessories', status: 'returned', location: 'student_centre', by: esther!, days: 15, listed: 14 })
  await claim(backpack, { by: baraka!, status: 'collected', days: 12, times: 3 })
  const drive = await found({ title: 'USB flash drive', picture: 'flash-drive', category: 'light_electronics', status: 'returned', location: 'main_library', by: me, days: 11, listed: 10 })
  const driveClaim = await claim(drive, { by: esther!, status: 'collected', days: 9, times: 2 })
  await tell(me, 'reward_released', drive._id, driveClaim._id, 8)
  const textbook = await found({ title: 'Mathematics textbook', picture: 'textbook', category: 'books', status: 'at_desk', location: 'lecture_hall', by: baraka!, days: 9, listed: 8 })
  await claim(textbook, { by: chebet!, status: 'refunded', days: 6 })
  const headphones = await found({ title: 'White earphones', picture: 'earphones', category: 'light_electronics', status: 'at_desk', location: 'cafeteria', by: daudi!, days: 13, listed: 12 })
  await claim(headphones, { by: amani!, status: 'expired', days: 9 })
  await claim(headphones, { by: baraka!, status: 'rejected', days: 8 })
  await claim(headphones, { by: chebet!, status: 'withdrawn', days: 7 })

  await found({ title: 'Pencil case', category: 'stationery', status: 'expired', location: 'lecture_hall', by: amani!, days: 6 })
  await found({ title: 'Folding chair cushion', category: 'other', status: 'withdrawn', location: 'other', by: baraka!, days: 4 })
  await found({ title: 'Old wool scarf', picture: 'scarf', category: 'clothing', status: 'disposed', location: 'student_centre', by: chebet!, days: 140, listed: 135 })

  // Lost reports still open, and one closed.
  const glasses = await lost('Reading glasses in a brown case', 'accessories', daudi!, 'searching', 'main_library', 5, categories.accessories.minReward)
  await photograph('reading-glasses', daudi!, glasses._id)
  const tablet = await lost('Tablet with a cracked corner', 'electronics', esther!, 'searching', 'admin_block', 3, categories.electronics.minReward * 2, 'A crack on the top left corner', 'town')
  await photograph('cracked-tablet', esther!, tablet._id)
  await lost('Green water bottle', 'other', baraka!, 'closed', 'cafeteria', 20, categories.other.minReward)
}
