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

interface Answer {
  id: string
  name: string
  text: string | null | undefined
  /** The claim being decided. */
  chosen: boolean
}

/**
 * One question: the desk's record on the soft grey, then the claimant's words on white. The answers
 * of two claimants stand side by side under the record.
 */
function Question({ title, desk, answers }: { title: string; desk?: ReactNode; answers: Answer[] }) {
  const several = answers.length > 1
  return (
    <section>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <div className={`grid gap-2 ${several ? 'grid-cols-2' : 'mid:grid-cols-2'}`}>
        {desk && (
          <div className={`rounded-lg bg-accent-soft px-3 py-2.5 ${several ? 'col-span-2' : ''}`}>
            <p className="text-sm text-soft">{words.atDesk}</p>
            <div className="font-semibold whitespace-pre-line">{desk}</div>
          </div>
        )}
        {answers.map(({ id, name, text, chosen }) => (
          <div
            key={id}
            className={`rounded-lg border-2 bg-card px-3 py-2.5 wrap-anywhere shadow-card ${several && chosen ? 'border-accent' : 'border-transparent'} ${desk || several ? '' : 'mid:col-span-2'}`}
          >
            <p className="text-sm text-soft">{words.wrote(name)}</p>
            <div className={`whitespace-pre-line ${text ? '' : 'text-soft'}`}>{text || words.nothing}</div>
          </div>
        ))}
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
  // Two fit beside each other on a phone. With more, the one picked is shown.
  const compared = inOrder.length === 2 ? inOrder : [claim]
  const answers = (read: (report: DeskClaim['lostReport']) => string | null | undefined): Answer[] =>
    compared.map((each) => ({ id: each.id, name: nameOf(each), text: read(each.lostReport), chosen: each === claim }))

  return (
    <>
      <div className="px-4">
        <h2 className="mt-6 mb-2 text-heading font-semibold">{words.heading(claims.length)}</h2>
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
                className={`press flex min-h-11 cursor-pointer flex-col rounded-lg border-2 bg-card p-2.5 text-left text-sm text-soft shadow-card ${
                  each === claim ? 'border-accent' : 'border-transparent hover:bg-wash'
                }`}
              >
                <span className={`block text-base text-ink ${each === claim ? 'font-bold' : 'font-medium'}`}>
                  {nameOf(each)}
                </span>
                <Facts claim={each} item={item} />
              </button>
            ))}
          </div>
        )}
        <div className="mt-2 rounded-lg bg-card p-4 shadow-card">
          <h3 className="text-heading font-semibold">{words.by(name)}</h3>
          <div className="mt-1 text-note text-soft empty:hidden">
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
        </div>

        <div className="mt-5 grid gap-5">
          <Question title={words.marks} desk={item.privateMarks || t.desk.record.none} answers={answers((report) => report.details?.marks)} />
          <Question title={words.contents} answers={answers((report) => report.details?.contents)} />
          <Question title={words.what} desk={itemTitle(item)} answers={answers((report) => report.title)} />
          <Question
            title={words.where}
            desk={[t.locations[item.location], item.exactSpot].filter(Boolean).join(', ')}
            answers={answers((report) => [t.locations[report.location], report.details?.lastSpot].filter(Boolean).join(', '))}
          />
          <Question title={words.when} desk={formatDay(item.date)} answers={answers((report) => formatDay(report.date))} />
          <Question title={words.description} desk={item.description} answers={answers((report) => report.description)} />
          <div className="grid gap-2 mid:grid-cols-2">
            <div className="rounded-lg bg-accent-soft px-3 py-2.5">
              <p className="text-sm text-soft">{words.atDesk}</p>
              <DeskPhoto id={item.photo} alt={t.item.photoOf(itemTitle(item))} />
            </div>
            {lost.photo && (
              <div className="rounded-lg bg-card px-3 py-2.5 shadow-card">
                <p className="text-sm text-soft">{words.theirPhoto(name)}</p>
                <DeskPhoto id={lost.photo} alt={words.theirPhoto(name)} />
              </div>
            )}
          </div>
        </div>
        <div className="h-5" />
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
