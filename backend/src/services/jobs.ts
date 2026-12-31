// The work that happens by time and not by a request. It runs at start and then at an interval.
// Each record is handled on its own, so one that fails does not stop the rest.
import { time } from '../config/rules.ts'
import { Claim } from '../models/Claim.ts'
import { Item } from '../models/Item.ts'
import { settle } from './checkout.ts'
import { leaveDemo, prepareDemo } from './demo.ts'
import * as lifecycle from './lifecycle.ts'
import type { PaymentProvider } from './payments.ts'
import { removeUnusedPhotos } from './photos.ts'

async function each<T>(records: T[], work: (record: T) => Promise<unknown>) {
  for (const record of records) {
    try {
      await work(record)
    } catch (error) {
      console.error(error)
    }
  }
}

export async function runJobs(provider: PaymentProvider, now = new Date(), demo = false) {
  // First, so that the rest works on the fresh data.
  if (demo) await prepareDemo(now)
  const due = { $lte: now }
  await each(await Item.find({ type: 'found', status: 'reported', expiresAt: due }, '_id'), (item) =>
    lifecycle.expireReport(item._id, now),
  )
  await each(await Claim.find({ status: 'approved', expiresAt: due }, '_id'), (claim) =>
    lifecycle.expireApproval(claim._id, now),
  )
  await removeUnusedPhotos(now)
  await settle(provider)
}

/** Runs the jobs now and again at each interval. Returns a function that stops them. */
export async function startJobs(provider: PaymentProvider, demo: boolean) {
  if (!demo) await leaveDemo()
  let running: Promise<void> | undefined
  const run = () => {
    // A run that outlasts the interval is not joined by another.
    running ??= runJobs(provider, new Date(), demo)
      .catch((error: unknown) => console.error(error))
      .finally(() => (running = undefined))
    return running
  }
  await run()
  const timer = setInterval(() => void run(), time.jobIntervalMinutes * 60_000)

  return async () => {
    clearInterval(timer)
    await running
  }
}
