// Values 2k and 2k+1 form a pair. counts[v] is how many times v occurs.
// Return, for each pair, the mean of its two counts.
function pairMeans(counts: number[]): number[] {
  const out: number[] = []
  for (let k = 0; k + 1 < counts.length; k += 2) {
    out.push(0) // replace 0
  }
  return out
}
