// Return how many different plugboards you can make with k cables, each joining two of the 26 letters, no letter used twice.
function plugboardCount(k: number): number {
  let result = 1
  for (let i = 0; i < k; i++) {
    const n = 26 - 2 * i
    result = result * ((n * (n - 1)) / 2) // not finished: the cables have no order
  }
  return result
}
