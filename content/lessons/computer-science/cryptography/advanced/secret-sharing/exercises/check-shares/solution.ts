function checkShares(shares: number[][], k: number, p: number): string {
  if (k < 2) return "threshold below 2"
  if (shares.length === 0) return "no shares"
  if (shares.length < k) return "too few shares"
  const seen = new Set<number>()
  for (const [x, y] of shares) {
    if (x === 0) return "x is zero"
    if (x < 0 || x >= p) return "x out of range"
    if (y < 0 || y >= p) return "y out of range"
    if (seen.has(x)) return "duplicate x"
    seen.add(x)
  }
  return "ok"
}
