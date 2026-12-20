// Add two points, each [x, y] or null for the point at infinity. slope(p, q), P and A are given.
function add(p: number[] | null, q: number[] | null): number[] | null {
  // 1. null plus anything is the other one
  // 2. a point plus its mirror image (same x, y values adding to 0 on the clock) is null
  const m = slope(p as number[], q as number[])
  // 3. x3 = m*m - x1 - x2, y3 = m*(x1 - x3) - y1, both on the clock
  return null
}
