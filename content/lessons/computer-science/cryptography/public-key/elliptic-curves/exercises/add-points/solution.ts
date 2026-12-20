// Add two points, each [x, y] or null for the point at infinity. slope(p, q), P and A are given.
function add(p: number[] | null, q: number[] | null): number[] | null {
  if (p === null) return q
  if (q === null) return p
  if (p[0] === q[0] && (p[1] + q[1]) % P === 0) return null
  const m = slope(p, q)
  const x = (((m * m - p[0] - q[0]) % P) + P) % P
  return [x, (((m * (p[0] - x) - p[1]) % P) + P) % P]
}
