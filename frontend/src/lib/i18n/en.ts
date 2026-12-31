import type { Category, ErrorCode, ItemStatus, LocationKey, Role } from '../types.ts'

const plurals = new Intl.PluralRules('en')
/** Picks the whole sentence for a number, so that no sentence is built from pieces. */
const count = (n: number, one: string, other: string) => (plurals.select(n) === 'one' ? one : other)

/** What is known about an item when saying what happens next. */
export interface NextFacts {
  /** The desk's name, if the item has a desk. */
  desk: string | null
  /** When the report expires, already formatted. */
  by: string | null
}

export const en = {
  appName: 'Campus Lost & Found',
  nav: { main: 'Main', browse: 'Browse', report: 'Report', mine: 'My items', desk: 'Desk' },
  skipToContent: 'Skip to content',
  back: 'Back',
  close: 'Close',
  loading: 'Loading…',
  retry: 'Try again',
  pageTitle: (page: string) => `${page} · Campus Lost & Found`,

  categories: {
    electronics: 'Electronics',
    light_electronics: 'Light electronics',
    accessories: 'Accessories',
    id_card: 'ID card',
    clothing: 'Clothing',
    books: 'Books',
    stationery: 'Stationery',
    other: 'Other',
  } satisfies Record<Category, string>,

  locations: {
    main_library: 'Main Library',
    science_block: 'Science Block',
    cafeteria: 'Cafeteria',
    sports_complex: 'Sports Complex',
    admin_block: 'Admin Block',
    lecture_hall: 'Lecture Hall',
    student_centre: 'Student Centre',
    parking_lot: 'Parking Lot',
    other: 'Somewhere else',
  } satisfies Record<LocationKey, string>,

  /** The words stamped on a large tag. */
  stamps: {
    reported: 'Not handed in',
    at_desk: 'At the desk',
    reserved: 'Reserved',
    ready_for_pickup: 'Ready to collect',
    returned: 'Returned',
    expired: 'Expired',
    withdrawn: 'Withdrawn',
    disposed: 'Disposed of',
    searching: 'Still missing',
    matched: 'Claim made',
    closed: 'Closed',
  } satisfies Record<ItemStatus, string>,

  /** An item's status, said as what happens next. `returned` is worded for both types. */
  next: {
    reported: ({ desk, by }: NextFacts) => {
      if (desk && by) return `Take it to the ${desk} by ${by}, or the report expires.`
      if (desk) return `Take it to the ${desk} so that staff can list it.`
      return 'Take it to the desk so that staff can list it.'
    },
    at_desk: () => 'If it is yours, claim it. Staff check your claim before you pay.',
    reserved: () => 'Staff approved a claim. It is held until that person pays.',
    ready_for_pickup: ({ desk }: NextFacts) =>
      desk ? `Waiting at the ${desk} to be collected with a pickup code.` : 'Waiting to be collected with a pickup code.',
    returned: () => 'This item is back with its owner. Nothing more to do.',
    expired: () => 'It was not handed in on time. Report it again if you still have it.',
    withdrawn: () => 'The finder withdrew this report.',
    disposed: () => 'Nobody claimed it in time, so the desk disposed of it.',
    searching: () => 'If you found it, report it so the desk can return it.',
    matched: () => 'A claim is being checked against this report.',
    closed: () => 'The owner closed this report.',
  } satisfies Record<ItemStatus, (facts: NextFacts) => string>,

  dates: {
    today: 'Today',
    yesterday: 'Yesterday',
    dayAndTime: (day: string, time: string) => `${day}, ${time}`,
    deskHours: (days: string, open: string, close: string) => `${days}, ${open} to ${close}`,
    dayRange: (first: string, last: string) => `${first} to ${last}`,
  },
  money: { kes: (amount: string) => `KES ${amount}` },

  account: {
    title: 'Your account',
    named: (name: string) => `Your account, ${name}`,
    signIn: 'Sign in',
    signOut: 'Sign out',
    create: 'Create an account',
    haveOne: 'I already have an account',
    name: 'Name',
    email: 'Email',
    password: 'Password',
    passwordHint: (min: number) => `At least ${min} characters.`,
    phone: 'Phone (optional)',
    phoneHint: 'Digits and spaces, such as +254 700 000 000.',
    demoTitle: 'Try the demo',
    demoHint: 'Shared accounts that every visitor uses. They start again each day.',
    demoRegister: 'This is a public demo. Use a made-up name, email and phone number, and a password you use nowhere else.',
    tryAs: {
      user: 'Try as a student',
      staff: 'Try as desk staff',
      admin: 'Try as an admin',
    } satisfies Record<Role, string>,
    roles: { user: 'Student or visitor', staff: 'Desk staff', admin: 'Admin' } satisfies Record<Role, string>,
    blocked: 'Account blocked',
    goOn: 'Continue without signing in',
  },

  /** What is wrong with a box, and what to do. */
  fields: {
    required: 'Fill this in.',
    invalid: 'This is not right. Change it and send again.',
    email: 'Enter an email address, such as name@example.com.',
    tooShort: (min: number) => `Use at least ${min} characters.`,
    tooLow: (min: string) => `Enter ${min} or more.`,
    tooHigh: (max: string) => `Enter ${max} or less.`,
    tooEarly: 'Pick a later date.',
    inFuture: 'Pick today or an earlier date.',
    wholeNumber: 'Enter a whole number.',
    /** By the API's own word for the problem. */
    server: {
      too_small: 'This is too short or too low. Change it and send again.',
      too_big: 'This is too long or too high. Shorten or lower it.',
      invalid_format: 'This is not in the right form. Check it.',
      invalid_value: 'Choose one of the options.',
      invalid_type: 'Fill this in.',
      custom: 'This cannot be used. Change it and send again.',
      in_future: 'Pick today or an earlier date.',
      unknown: 'That choice no longer exists. Pick another.',
      not_on_campus: 'That place is not on this campus. Pick another.',
      unavailable: 'That photo cannot be used any more. Choose it again.',
    },
  },

  browse: {
    title: 'Lost property',
    searchLabel: 'Search items',
    searchFound: 'What did you lose?',
    searchLost: 'What did you find?',
    typeNav: 'Found or lost',
    found: (n: number | null) => (n === null ? 'Found' : `Found, ${n}`),
    lost: (n: number | null) => (n === null ? 'Lost' : `Lost, ${n}`),
    filters: 'Filters',
    filtersOn: (n: number) => `Filters, ${n} on`,
    campus: 'Campus',
    chooseCampus: 'Choose a campus',
    allCampuses: 'All campuses',
    category: 'Category',
    anyCategory: 'Any category',
    location: 'Place',
    anyLocation: 'Any place',
    from: 'From date',
    to: 'To date',
    apply: 'Show items',
    clear: 'Clear filters',
    results: (n: number) => count(n, `${n} item shown`, `${n} items shown`),
    more: 'Show more',
    noneFound: 'Nothing has been handed in here yet',
    noneFoundHint: 'Found something? Report it and take it to a desk.',
    noneLost: 'Nothing is reported lost here',
    noneLostHint: 'Lost something? Report it so that it can be matched.',
    noMatch: 'Nothing matches your search',
    noMatchHint: 'Try fewer words, or clear the filters.',
    reportFound: 'Report a found item',
    reportLost: 'Report a lost item',
  },

  item: {
    idCardTitle: (type: 'found' | 'lost') => (type === 'found' ? 'ID card' : 'Lost ID card'),
    lostTagPlace: (place: string) => `Lost: ${place}`,
    photoPrivate: 'Photo kept private',
    noPhoto: 'No photo',
    photoOf: (title: string) => `Photo of ${title}`,
    tabTitle: (ref: string, title: string) => `${ref}, ${title}`,
    share: 'Share',
    linkCopied: 'Link copied.',
    copyFailed: 'Could not copy. Copy the address from your browser instead.',
    found: 'Found',
    lost: 'Lost',
    placeAndDate: (place: string, date: string) => `${place}, ${date}`,
    deskAt: (desk: string, place: string) => `${desk}, ${place}`,
    heldAt: 'Held at',
    handInAt: 'Hand in at',
    deskHours: 'Desk open',
    campus: 'Campus',
    category: 'Category',
    reward: 'Reward',
    description: 'Description',
    next: 'What happens next',
    progress: 'Progress',
    done: 'Done',
    now: 'Now',
    toDo: 'Still to come',
    steps: {
      found: 'Found',
      atDesk: 'Held at the desk',
      claim: 'Claim checked by staff',
      collect: 'Paid and collected',
      reportedLost: 'Reported lost',
      search: 'Being looked for',
      match: 'Claim checked by staff',
      back: 'Back with its owner',
    },
    cost: 'What it costs to get back',
    costFrom: (amount: string) =>
      `At least ${amount}, paid only after staff agree it is yours. You set the reward on your lost report.`,
    costWalkIn: (amount: string) =>
      `At least ${amount}, the desk's share only: the finder has no account. You pay only after staff agree it is yours.`,
    rewardOffered: (amount: string) => `The owner offers ${amount}, paid once the item is collected.`,
    toFinder: (amount: string) => `${amount} to the finder`,
    toDesk: (amount: string) => `${amount} to the desk`,
    waiver: "Can't pay, or it's an ID card? You can ask for the fee to be waived.",
    demoMoney: 'Demo payment, no real money.',
    claim: 'This is mine',
    foundIt: 'I found this',
    gone: 'This item is not listed',
    goneHint: 'It may have been collected or closed, or the reference is wrong.',
    browseInstead: 'Browse found items',
  },

  notFound: {
    title: 'Page not found',
    hint: 'The address may be mistyped, or the page is not built yet.',
    home: 'Go to Browse',
  },

  crashed: {
    title: 'Something went wrong',
    hint: 'Reload the page. If it happens again, try later.',
    reload: 'Reload',
  },

  /** Each says what to do. `WRONG_CODE` also takes how many tries are left. */
  errors: {
    NETWORK: 'Cannot reach the server. Check your connection, then try again.',
    INTERNAL: 'Something went wrong on our side. Try again in a moment.',
    DB_UNAVAILABLE: 'The service is starting or busy. Try again in a minute.',
    BAD_REQUEST: 'That could not be read. Reload the page and try again.',
    VALIDATION: 'Some details are not right. Check the marked fields and send again.',
    REWARD_TOO_LOW: 'The reward is below the minimum for this category. Enter a higher amount.',
    UNAUTHENTICATED: 'You have been signed out (the demo resets each day). Sign in again.',
    BAD_CREDENTIALS: 'That email and password do not match. Check both and try again.',
    BANNED: 'This account is blocked. Ask at a desk if you think that is a mistake.',
    FORBIDDEN: 'Your account cannot do this. Sign in with one that can.',
    CONFLICT_OF_INTEREST: 'You found or claimed this item, so ask another member of staff to do it.',
    CANNOT_CLAIM_OWN: 'You reported finding this item, so you cannot claim it.',
    DEMO_ACCOUNT: 'The shared demo accounts cannot be changed. Register your own to try this.',
    OWN_ACCOUNT: 'You cannot change your own account. Ask another admin.',
    NOT_FOUND: 'That is not here any more. Go back and reload the list.',
    EMAIL_TAKEN: 'That email already has an account. Sign in instead.',
    INVALID_STATE: 'This has changed since you opened it. Reload to see where it stands.',
    ITEM_NOT_AVAILABLE: 'This item can no longer be claimed. Browse for others.',
    LOST_REPORT_UNAVAILABLE: 'That lost report cannot be used. Pick another, or write a new one.',
    CATEGORY_MISMATCH: 'Your lost report is in another category. Pick a matching report, or write a new one.',
    ALREADY_CLAIMED: 'You already have a claim for this item. See it under My items.',
    CLAIM_REJECTED: 'Staff rejected your claim for this item. Ask at the desk if that is a mistake.',
    CLAIM_LIMIT:
      'You already have the most open claims allowed. Withdraw one under My items. The demo accounts are shared, so another visitor may have made them: you can also register your own.',
    REPORT_EXPIRED: 'This report expired before the item was handed in. Ask the finder to report it again.',
    APPROVAL_EXPIRED: 'The time to pay ran out. Claim the item again if it is still listed.',
    PAYMENT_FAILED: 'The payment did not go through. No money moved. Try again.',
    WAIVER_NOT_ALLOWED: 'That waiver reason does not fit this item. Choose another reason.',
    WRONG_CODE: (triesLeft: number) =>
      count(
        triesLeft,
        `That code is wrong. ${triesLeft} try left. Ask the owner to show it again.`,
        `That code is wrong. ${triesLeft} tries left. Ask the owner to show it again.`,
      ),
    CODE_LOCKED: 'Too many wrong codes. Issue a new code, then ask the owner for it.',
    DISPUTE_OPEN: 'A dispute is open, so this is on hold until an admin decides.',
    CLAIMS_OPEN: 'There are open claims on this. Decide or withdraw them first.',
    TOO_EARLY: 'It is too soon to do this. Try again after the waiting period.',
    UNSUPPORTED_PHOTO: 'That file is not a JPEG, PNG or WebP photo. Choose another.',
    STORAGE_FULL: 'Photo storage is full. Send this without a photo, or try later.',
    PAYLOAD_TOO_LARGE: 'That file is too large. Choose a photo under 2 MB.',
    RATE_LIMITED: 'Too many tries. Wait a few minutes, then try again.',
  } satisfies Record<Exclude<ErrorCode, 'WRONG_CODE'>, string> & { WRONG_CODE: (triesLeft: number) => string },
}
