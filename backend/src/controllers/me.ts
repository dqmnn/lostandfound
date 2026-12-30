import type { z } from 'zod'
import { signedIn, type Input } from '../middleware/handle.ts'
import { Claim } from '../models/Claim.ts'
import { Item } from '../models/Item.ts'
import { Transaction } from '../models/Transaction.ts'
import type { pageQuery } from '../routes/schemas.ts'
import { ownClaim, serializeItem } from '../serializers.ts'
import { afterCursor, newestFirst, pageLimit, toPage } from '../services/paging.ts'

type Paged = Input<undefined, z.infer<typeof pageQuery>>

export async function myItems(input: Paged) {
  const rows = await Item.find({
    $and: [{ reporter: signedIn(input)._id }, afterCursor('date', input.query.cursor)],
  })
    .sort(newestFirst('date'))
    .limit(pageLimit)
  return toPage(rows, (item) => item.date, (item) => serializeItem(item, 'owner'))
}

export async function myClaims(input: Paged) {
  const rows = await Claim.find({
    $and: [{ claimant: signedIn(input)._id }, afterCursor('createdAt', input.query.cursor)],
  })
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  const items = await Item.find({ _id: { $in: rows.flatMap((claim) => [claim.item, claim.lostItem]) } })
  const payments = await Transaction.find({ claim: { $in: rows.map((claim) => claim._id) } })
  const byId = new Map(items.map((item) => [item.id, item]))

  return toPage(
    rows,
    (claim) => claim.createdAt,
    (claim) =>
      ownClaim(
        claim,
        byId.get(claim.item.toString())!,
        byId.get(claim.lostItem.toString())!,
        payments.find((payment) => payment.claim.equals(claim._id)),
      ),
  )
}
