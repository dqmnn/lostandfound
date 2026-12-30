import type { z } from 'zod'
import type { Input } from '../middleware/handle.ts'
import { AuditLog } from '../models/AuditLog.ts'
import { Item } from '../models/Item.ts'
import { User } from '../models/User.ts'
import type { pageQuery } from '../routes/schemas.ts'
import { auditEntry } from '../serializers.ts'
import { afterCursor, newestFirst, pageLimit, toPage } from '../services/paging.ts'

type Paged = Input<undefined, z.infer<typeof pageQuery>>

export async function listAudit({ query }: Paged) {
  const rows = await AuditLog.find(afterCursor('createdAt', query.cursor))
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  const [actors, items] = await Promise.all([
    User.find({ _id: { $in: rows.map((row) => row.actor) } }),
    Item.find({ _id: { $in: rows.map((row) => row.item) } }, 'ref'),
  ])
  return toPage(
    rows,
    (row) => row.createdAt,
    (row) =>
      auditEntry(
        row,
        actors.find((actor) => actor._id.equals(row.actor)) ?? null,
        items.find((item) => item._id.equals(row.item))?.ref ?? null,
      ),
  )
}
