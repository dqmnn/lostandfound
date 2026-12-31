import { formatKes, formatNumber } from '../lib/format.ts'
import { t } from '../lib/i18n/index.ts'
import { splitReward } from '../lib/money.ts'
import type { Item, Meta } from '../lib/types.ts'
import { Split } from './Split.tsx'

/**
 * What an owner pays and who gets it. A found item has no reward until an owner sets one on a
 * lost report, so the category's minimum is shown. A lost item shows the reward offered.
 */
export function CostSection({ item, meta }: { item: Item; meta: Meta }) {
  const minimum = meta.categories.find((each) => each.key === item.category)!.minReward
  const reward = item.type === 'lost' ? item.reward : minimum
  if (reward === null) return null
  const share = splitReward(reward, meta.finderSharePercent)
  const paid = item.walkIn ? share.desk : reward

  return (
    <section>
      <h2 className="mt-6 mb-2 text-heading font-bold">{item.type === 'lost' ? t.item.reward : t.item.cost}</h2>
      <p>
        {item.type === 'lost'
          ? t.item.rewardOffered(formatKes(reward))
          : item.walkIn
            ? t.item.costWalkIn(formatKes(paid))
            : t.item.costFrom(formatKes(paid))}
      </p>
      <Split
        finder={item.walkIn ? undefined : t.item.toFinder(formatNumber(share.finder))}
        desk={t.item.toDesk(formatNumber(share.desk))}
      />
      {item.type === 'found' && <p className="mt-2 text-note text-soft">{t.item.waiver}</p>}
      {meta.demo && <p className="mt-2 text-note text-soft">{t.item.demoMoney}</p>}
    </section>
  )
}
