// Every limit, amount, category and time period in the app. Nothing else may hard-code one.

export const categories = {
  electronics: { minReward: 500 },
  light_electronics: { minReward: 200 },
  accessories: { minReward: 150 },
  id_card: { minReward: 100 },
  clothing: { minReward: 100 },
  books: { minReward: 100 },
  stationery: { minReward: 50 },
  other: { minReward: 50 },
} as const

export type Category = keyof typeof categories
export const categoryKeys = Object.keys(categories) as [Category, ...Category[]]

export const locationKeys = [
  'main_library',
  'science_block',
  'cafeteria',
  'sports_complex',
  'admin_block',
  'lecture_hall',
  'student_centre',
  'parking_lot',
  'other',
] as const

export type LocationKey = (typeof locationKeys)[number]

export const money = {
  currency: 'KES',
  /** The finder's part of the reward, rounded down. The desk gets the rest. */
  finderSharePercent: 80,
  maxReward: 100_000,
}

export const claims = {
  maxOpenPerPerson: 3,
}

export const waivers = {
  /** `id_card` applies to ID cards only. */
  reasons: ['id_card', 'hardship'],
} as const

export type WaiverReason = (typeof waivers.reasons)[number]

export const time = {
  /** Campus time (Nairobi), used to tell what "today" is. */
  utcOffsetHours: 3,
  reportExpiryHours: 48,
  approvalExpiryHours: 48,
  collectionFlagDays: 14,
  disposalAfterDays: 90,
  /** How often the server looks for what has expired. */
  jobIntervalMinutes: 5,
}

export const pickup = {
  codeDigits: 6,
  maxTries: 5,
}

export const photos = {
  maxDimension: 1600,
  maxBytes: 2 * 1024 * 1024,
  types: ['image/jpeg', 'image/png', 'image/webp'],
  /** All photos together. A free database holds 512 MB. */
  maxStoredBytes: 300 * 1024 * 1024,
  /** Uploads not yet used by anything that are kept per person; older ones go. */
  maxUnattached: 10,
  /** How long an unused upload is kept. */
  unusedHours: 24,
}

export const text = {
  nameMax: 80,
  emailMax: 254,
  phoneMax: 20,
  titleMax: 80,
  descriptionMax: 500,
  detailMax: 500,
  spotMax: 120,
  reasonMax: 300,
  searchMax: 80,
}

/** How a lost report is scored against a found item of the same category. */
export const matching = {
  sameCampus: 3,
  /** On top of the campus. */
  sameLocation: 2,
  /** Lost and found at most this many days apart. */
  closeDays: 2,
  closeDate: 3,
  nearDays: 7,
  nearDate: 1,
  /** Per word the two titles share. */
  sharedWord: 2,
  maxWordPoints: 4,
  wordMin: 3,
  commonWords: ['the', 'and', 'with', 'for', 'lost', 'found'],
  threshold: 6,
  /** Found this long before the day the owner says it was lost, people misremember. */
  daysBefore: 1,
  daysAfter: 30,
  perReport: 5,
}

export const lists = {
  pageSize: 20,
}

export const auth = {
  passwordMin: 8,
  /** bcrypt ignores everything after 72 bytes. */
  passwordMaxBytes: 72,
  bcryptCost: 12,
  tokenDays: 7,
  jwtSecretMin: 32,
}

const minute = 60_000

export const rateLimits = {
  /** Failed sign-ins only, per address and account: a campus network shares one address. */
  signIn: { limit: 10, windowMs: 15 * minute },
  /** Failed sign-ins only, per address, whatever the account. */
  signInPerAddress: { limit: 100, windowMs: 15 * minute },
  register: { limit: 10, windowMs: 60 * minute },
  demoSignIn: { limit: 60, windowMs: 15 * minute },
  /** Per signed-in person. */
  report: { limit: 30, windowMs: 24 * 60 * minute },
  claim: { limit: 20, windowMs: 60 * minute },
  /** Per signed-in person. */
  upload: { limit: 60, windowMs: 60 * minute },
  /** Desk hand-over, per signed-in person. */
  pickup: { limit: 20, windowMs: 15 * minute },
}

/** Item references look like LF-0427. */
export const reference = { prefix: 'LF', digits: 4 }
