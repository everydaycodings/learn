// From the last exercise.
function pairMeans(counts: number[]): number[] {
  const out: number[] = []
  for (let k = 0; k + 1 < counts.length; k += 2) {
    out.push((counts[k] + counts[k + 1]) / 2)
  }
  return out
}
