// pairMeans (the last exercise) is written above.
// For each pair of values (2k, 2k+1) whose mean e is at least 4, add (counts[2k] - e)^2 / e.
// Return [that total times 1000 rounded down, how many pairs were used].
function pairsStatistic(counts: number[]): number[] {
  const means = pairMeans(counts)
  let total = 0
  let used = 0
  means.forEach((e, k) => {
    if (e < 4) return
    total += (counts[2 * k] - e) ** 2 / e
    used += 1
  })
  return [Math.floor(total * 1000), used]
}
