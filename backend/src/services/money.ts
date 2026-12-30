import { money } from '../config/rules.ts'

/**
 * How a reward is paid. A finder with no account is owed nothing,
 * so the owner then pays the desk's share only.
 */
export function splitReward(reward: number, finderHasAccount: boolean) {
  const finderShare = Math.floor((reward * money.finderSharePercent) / 100)
  const deskShare = reward - finderShare
  return finderHasAccount
    ? { amount: reward, finderShare, deskShare }
    : { amount: deskShare, finderShare: 0, deskShare }
}
