const P = 17, A = 2 // the clock has 17 hours; A is the 2 in y² = x³ + 2x + 2
function inverse(a: number): number {
  for (let x = 1; x < P; x++) if ((((a * x) % P) + P) % P === 1) return x
  throw new Error("no inverse")
}
function slope(p: number[], q: number[]): number {
  const [x1, y1] = p, [x2, y2] = q
  if (x1 === x2 && y1 === y2) return (((3 * x1 * x1 + A) * inverse(2 * y1)) % P + P) % P
  return ((((y2 - y1) * inverse(x2 - x1)) % P) + P) % P
}
function add(p: number[] | null, q: number[] | null): number[] | null {
  if (p === null) return q
  if (q === null) return p
  if (p[0] === q[0] && (p[1] + q[1]) % P === 0) return null
  const m = slope(p, q)
  const x = (((m * m - p[0] - q[0]) % P) + P) % P
  return [x, (((m * (p[0] - x) - p[1]) % P) + P) % P]
}
