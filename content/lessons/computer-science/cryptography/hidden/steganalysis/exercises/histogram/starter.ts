// counts[v] is how many times the value v occurs in `values`. All values are below `size`.
function histogram(values: number[], size: number): number[] {
  const counts: number[] = new Array(size).fill(0)
  for (const v of values) {
    counts[v] += 0 // replace 0
  }
  return counts
}
