// Dates and amounts, in the words of a language. Days and times are those of the campus.
import { language, t, type Language } from './i18n/index.ts'

const timeZone = 'Africa/Nairobi'
const locales: Record<Language, string> = { en: 'en-GB' }

/** A plain day (YYYY-MM-DD) or a moment. */
const toDate = (value: string) => new Date(value)

/** The day on campus, as YYYY-MM-DD. */
const campusDay = (at: Date) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(at)

/** Today on campus, for date boxes. */
export const campusToday = () => campusDay(new Date())

/** "Wed 14 Oct", with the year when it is not this one. */
export function formatDay(value: string, lang: Language = language, now = new Date()) {
  const date = toDate(value)
  const otherYear = campusDay(date).slice(0, 4) !== campusDay(now).slice(0, 4)
  return new Intl.DateTimeFormat(locales[lang], {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: otherYear ? 'numeric' : undefined,
  })
    .format(date)
    .replace(',', '')
}

/** "Today", "Yesterday" or the day. */
export function formatRelativeDay(value: string, lang: Language = language, now = new Date()) {
  const day = campusDay(toDate(value))
  if (day === campusDay(now)) return t.dates.today
  if (day === campusDay(new Date(now.getTime() - 86_400_000))) return t.dates.yesterday
  return formatDay(value, lang, now)
}

/** "Friday, 9:40", for a moment within the coming week. */
export function formatDayTime(value: string, lang: Language = language) {
  const date = toDate(value)
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locales[lang], { timeZone, ...options }).format(date)
  return t.dates.dayAndTime(part({ weekday: 'long' }), part({ hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }))
}

const ago: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
]

/** A length of time in its largest whole unit, such as "2 hours"; at least a minute. */
export function formatSpan(ms: number, lang: Language = language) {
  const [unit, size] = ago.find(([, size]) => Math.abs(ms) >= size) ?? ago.at(-1)!
  return new Intl.NumberFormat(locales[lang], { style: 'unit', unit, unitDisplay: 'long' }).format(
    Math.max(1, Math.floor(Math.abs(ms) / size)),
  )
}

/** "5 hours ago". */
export const formatAgo = (value: string, lang: Language = language, now = new Date()) =>
  t.dates.ago(formatSpan(now.getTime() - toDate(value).getTime(), lang))

export const formatNumber = (value: number, lang: Language = language) =>
  new Intl.NumberFormat(locales[lang]).format(value)

export const formatKes = (amount: number, lang: Language = language) => t.money.kes(formatNumber(amount, lang))

/** "Mon" for day 1, "Sun" for day 7. */
export const formatWeekday = (day: number, lang: Language = language) =>
  // 2024-01-01 was a Monday.
  new Intl.DateTimeFormat(locales[lang], { weekday: 'short', timeZone: 'UTC' }).format(Date.UTC(2024, 0, day))

/** "Wed 14 Oct, 9:40". */
export const formatMoment = (value: string, lang: Language = language) =>
  t.dates.dayAndTime(
    formatDay(value, lang),
    new Intl.DateTimeFormat(locales[lang], { timeZone, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).format(
      toDate(value),
    ),
  )

/** "Mon to Fri, 8:00 to 17:00". Day 1 is Monday. */
export function formatHours(hours: { days: number[]; open: string; close: string }, lang: Language = language) {
  const days = [...hours.days].sort((a, b) => a - b)
  const name = (day: number) => formatWeekday(day, lang)
  const first = days[0]!
  const last = days.at(-1)!
  const unbroken = days.length > 2 && last - first === days.length - 1
  const said = unbroken
    ? t.dates.dayRange(name(first), name(last))
    : new Intl.ListFormat(locales[lang]).format(days.map(name))
  const clock = (time: string) => time.replace(/^0/, '')
  return t.dates.deskHours(said, clock(hours.open), clock(hours.close))
}
