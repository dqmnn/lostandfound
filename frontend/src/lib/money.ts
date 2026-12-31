/** How a reward is split, as the server does it: the finder's part is rounded down. */
export function splitReward(reward: number, finderSharePercent: number) {
  const finder = Math.floor((reward * finderSharePercent) / 100)
  return { finder, desk: reward - finder }
}
