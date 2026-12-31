import { formatDay } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { usePhoto } from '../lib/photo.ts'
import type { DeskItem, Person } from '../lib/types.ts'

/** Contact details, for those who are sent them. */
export function Contact({ person }: { person: Person }) {
  if (person.email === undefined) return null
  const contacts = [person.email, person.phone].filter(Boolean)
  return <span className="block font-normal">{contacts.length ? contacts.join(', ') : t.desk.contact.hidden}</span>
}

/** A person's name, with those details. */
export function PersonLines({ person }: { person: Person }) {
  return (
    <>
      <span className="block">{person.name}</span>
      <Contact person={person} />
    </>
  )
}

/** The photo staff see: private for an ID card or anything not listed, so it is always fetched. */
export function DeskPhoto({ id, alt }: { id: string | null; alt: string }) {
  const src = usePhoto(id, true)
  if (!src) return null
  return <img src={src} alt={alt} className="my-2 max-h-64 w-full rounded-sm bg-page object-contain" />
}

/** What was recorded about a found item, on manila as on its tag. */
export function DeskRecord({ item, title }: { item: DeskItem; title: string }) {
  const words = t.desk.record
  const reported = item.status === 'reported'
  const facts = [
    [words.marks, item.privateMarks],
    [words.category, t.categories[item.category]],
    [words.found, t.item.placeAndDate(t.locations[item.location], formatDay(item.date))],
    [words.exactSpot, item.exactSpot],
    [words.description, item.description],
  ] as const

  return (
    <section className="mt-6">
      <h2 className="mb-2 text-heading font-bold">{reported ? words.reported : words.heading}</h2>
      <div className="rounded-md bg-manila px-3 py-1">
        <DeskPhoto id={item.photo} alt={t.item.photoOf(title)} />
        <dl>
          {facts.map(
            ([term, value]) =>
              value && (
                <div key={term} className="border-b-[1.5px] border-manila-edge py-2 last:border-0">
                  <dt className="text-sm text-manila-ink">{term}</dt>
                  <dd className="font-semibold whitespace-pre-line">{value}</dd>
                </div>
              ),
          )}
          <div className="py-2">
            <dt className="text-sm text-manila-ink">{words.finder}</dt>
            <dd className="font-semibold">
              {item.reporter ? <PersonLines person={item.reporter} /> : words.walkInFinder}
            </dd>
          </div>
        </dl>
      </div>
      {item.privateMarks && <p className="mt-1.5 text-note text-soft">{words.neverShown}</p>}
    </section>
  )
}
