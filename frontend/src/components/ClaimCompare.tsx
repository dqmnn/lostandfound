// What the desk recorded beside what each claimant wrote. Facts are shown; nothing is scored.
import { useState, type ReactNode } from 'react'
import { itemTitle } from '../lib/desk.ts'
import { formatDay, formatKes, formatSpan } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import type { DeskClaim, DeskItem, Meta } from '../lib/types.ts'
import { ClaimDecision } from './ClaimDecision.tsx'
import { DeskPhoto, PersonLines } from './DeskRecord.tsx'

const words = t.desk.claim

function timing(claim: DeskClaim, item: DeskItem) {
  const span = formatSpan(Date.parse(item.listedAt!) - Date.parse(claim.lostReport.createdAt))
  return claim.reportedBeforeListing ? words.before(span) : words.after(span)
}

/** The facts about one claimant. Those staff should weigh are in red. */
function Facts({ claim, item }: { claim: DeskClaim; item: DeskItem }) {
  return (
    <>
      <span className={`block ${claim.reportedBeforeListing ? '' : 'font-semibold text-red'}`}>
        {timing(claim, item)}
      </span>
      {claim.editedAfterListing && <span className="block font-semibold text-red">{words.edited}</span>}
      {claim.claimantWorksHere && <span className="block font-semibold text-ink">{words.worksHere}</span>}
    </>
  )
}

/** One question: the desk's record on manila, then the claimant's words. */
function Question({ title, desk, theirs, name }: { title: string; desk?: ReactNode; theirs: ReactNode; name: string }) {
  return (
    <section className="border-t border-line pt-3 pb-1 first:border-t-2 first:border-ink">
      <h3 className="mb-1.5 font-bold">{title}</h3>
      <div className="grid gap-px mid:grid-cols-2">
        {desk && (
          <div className="bg-manila px-3 py-2">
            <p className="text-sm text-manila-ink">{words.atDesk}</p>
            <div className="font-semibold whitespace-pre-line">{desk}</div>
          </div>
        )}
        <div className={`border border-line px-3 py-2 ${desk ? '' : 'mid:col-span-2'}`}>
          <p className="text-sm text-soft">{words.wrote(name)}</p>
          <div className={`whitespace-pre-line ${theirs ? '' : 'text-soft'}`}>{theirs || words.nothing}</div>
        </div>
      </div>
    </section>
  )
}

interface Props {
  /** The claims waiting for a decision, at least one. */
  claims: DeskClaim[]
  item: DeskItem
  meta: Meta
  onDone: (message: string) => void
  onOvertaken: (error: unknown) => void
}

export function ClaimCompare({ claims, item, meta, onDone, onOvertaken }: Props) {
  const [chosen, setChosen] = useState<string | null>(null)
  // The one who claimed first, unless another was picked and is still waiting.
  const inOrder = [...claims].reverse()
  const claim = inOrder.find((each) => each.id === chosen) ?? inOrder[0]!
  const lost = claim.lostReport
  const nameOf = (each: DeskClaim) => each.claimant?.name ?? words.unnamed
  const name = nameOf(claim)

  return (
    <>
      <div className="px-4">
        <h2 className="mt-5 mb-2 text-heading font-bold">{words.heading(claims.length)}</h2>
        {claims.length > 1 && (
          // Held at the top with two, so that they can be switched between from any place,
          // unless the screen is too short to spare the room.
          <div
            role="group"
            aria-label={words.claimants}
            className={`grid grid-cols-2 gap-2 bg-page py-2 ${claims.length === 2 ? 'top-0 z-10 [@media(min-height:40rem)]:sticky' : ''}`}
          >
            {inOrder.map((each) => (
              <button
                key={each.id}
                type="button"
                aria-pressed={each === claim}
                onClick={() => setChosen(each.id)}
                className={`min-h-11 cursor-pointer rounded-md border-2 p-2 text-left text-sm text-soft ${
                  each === claim ? 'border-ink' : 'border-line hover:bg-wash'
                }`}
              >
                <span className="block text-base font-bold text-ink">{nameOf(each)}</span>
                <Facts claim={each} item={item} />
              </button>
            ))}
          </div>
        )}
        <h3 className="mt-3 text-heading font-bold">{words.by(name)}</h3>
        <div className="mt-1 mb-3 text-note text-soft">
          {claims.length === 1 && <Facts claim={claim} item={item} />}
          {claim.claimant && claim.claimant.email !== undefined && (
            <div className="text-ink">
              <PersonLines person={claim.claimant} />
            </div>
          )}
          {lost.reward !== null && <p>{words.reward(formatKes(lost.reward))}</p>}
          {claim.waiverRequest && (
            <p className="mt-1 font-semibold text-ink">
              {words.waiverAsked(words.waiveReasons[claim.waiverRequest.reason])}
              {claim.waiverRequest.note && <span className="block font-normal">{claim.waiverRequest.note}</span>}
            </p>
          )}
        </div>

        <Question title={words.marks} desk={item.privateMarks || t.desk.record.none} theirs={lost.details?.marks} name={name} />
        <Question title={words.contents} theirs={lost.details?.contents} name={name} />
        <Question title={words.what} desk={itemTitle(item)} theirs={lost.title} name={name} />
        <Question
          title={words.where}
          desk={[t.locations[item.location], item.exactSpot].filter(Boolean).join(', ')}
          theirs={[t.locations[lost.location], lost.details?.lastSpot].filter(Boolean).join(', ')}
          name={name}
        />
        <Question title={words.when} desk={formatDay(item.date)} theirs={formatDay(lost.date)} name={name} />
        <Question title={words.description} desk={item.description} theirs={lost.description} name={name} />
        <div className="mt-3 grid gap-3 mid:grid-cols-2">
          <div className="rounded-md bg-manila px-3 py-2">
            <p className="text-sm text-manila-ink">{words.atDesk}</p>
            <DeskPhoto id={item.photo} alt={t.item.photoOf(itemTitle(item))} />
          </div>
          {lost.photo && (
            <div className="rounded-md border border-line px-3 py-2">
              <p className="text-sm text-soft">{words.theirPhoto(name)}</p>
              <DeskPhoto id={lost.photo} alt={words.theirPhoto(name)} />
            </div>
          )}
        </div>
        <div className="h-4" />
      </div>
      <ClaimDecision
        key={claim.id}
        claim={claim}
        name={name}
        item={item}
        meta={meta}
        onDone={onDone}
        onOvertaken={onOvertaken}
      />
    </>
  )
}
