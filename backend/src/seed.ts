import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import { locationKeys, type LocationKey } from './config/rules.ts'
import { Campus } from './models/Campus.ts'
import { Desk } from './models/Desk.ts'
import { User } from './models/User.ts'
import { roles } from './models/statuses.ts'
import { hashPassword } from './services/accounts.ts'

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

/**
 * Fills an empty demo database. `npm run demo` calls this before the API starts listening.
 * Stage 3 adds items and claims in every status.
 */
export async function seedDemoData(): Promise<void> {
  for (const model of Object.values(mongoose.models)) {
    if (await model.exists({})) throw new Error('The database already has data, so it was not seeded.')
  }

  await Campus.create(campuses)
  const [library] = await Desk.create(desks)
  // Demo accounts are entered with one tap. Nobody knows their password.
  const passwordHash = await hashPassword(randomBytes(32).toString('base64url'))
  await User.create(
    roles.map((role) => ({
      name: demoNames[role],
      email: `${role}@demo.test`,
      passwordHash,
      role,
      desk: role === 'staff' ? library!._id : null,
      demo: true,
    })),
  )
}
