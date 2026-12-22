// Return L(x) = (x - 1) / n, where x is known to be 1 plus a multiple of n.
function lFunction(x: number, n: number): number {
  return Math.floor((x - 1) / n)
}
