import * as rules from '../config/rules.ts'
import { Campus } from '../models/Campus.ts'
import { Desk } from '../models/Desk.ts'

export async function getMeta(demo: boolean) {
  const [campuses, desks] = await Promise.all([
    Campus.find().sort({ name: 1 }),
    Desk.find().sort({ name: 1 }),
  ])
  return {
    demo,
    currency: rules.money.currency,
    finderSharePercent: rules.money.finderSharePercent,
    reference: rules.reference,
    categories: rules.categoryKeys.map((key) => ({ key, minReward: rules.categories[key].minReward })),
    locations: rules.locationKeys,
    campuses: campuses.map(({ key, name, locations }) => ({ key, name, locations })),
    desks: desks.map((desk) => ({
      id: desk.id,
      campus: desk.campus,
      name: desk.name,
      place: desk.place,
      hours: { days: desk.hours!.days, open: desk.hours!.open, close: desk.hours!.close },
    })),
    limits: {
      maxOpenClaims: rules.claims.maxOpenPerPerson,
      maxReward: rules.money.maxReward,
      passwordMin: rules.auth.passwordMin,
      photoMaxBytes: rules.photos.maxBytes,
      photoMaxDimension: rules.photos.maxDimension,
      photoTypes: rules.photos.types,
      pageSize: rules.lists.pageSize,
      text: rules.text,
      reportExpiryHours: rules.time.reportExpiryHours,
      approvalExpiryHours: rules.time.approvalExpiryHours,
      collectionFlagDays: rules.time.collectionFlagDays,
      disposalAfterDays: rules.time.disposalAfterDays,
      pickupCodeDigits: rules.pickup.codeDigits,
    },
  }
}
