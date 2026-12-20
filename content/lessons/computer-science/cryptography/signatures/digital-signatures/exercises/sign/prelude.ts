const P = 17, A = 2, N = 19 // the clock of 17, the 2 in the curve's equation, and the order of G
const G = [5, 1]
const mod = (a: number, m: number) => ((a % m) + m) % m
function inverse(a: number, m: number): number {
  for (let x = 1; x < m; x++) if (mod(a * x, m) === 1) return x
  throw new Error("no inverse")
}
function add(p: number[] | null, q: number[] | null): number[] | null {
  if (p === null) return q
  if (q === null) return p
  const [x1, y1] = p, [x2, y2] = q
  if (x1 === x2 && mod(y1 + y2, P) === 0) return null
  const m = x1 === x2 && y1 === y2 ? mod((3 * x1 * x1 + A) * inverse(mod(2 * y1, P), P), P) : mod((y2 - y1) * inverse(mod(x2 - x1, P), P), P)
  const x = mod(m * m - x1 - x2, P)
  return [x, mod(m * (x1 - x) - y1, P)]
}
function multiply(k: number, p: number[] | null): number[] | null {
  let result: number[] | null = null
  for (const bit of k.toString(2)) {
    result = add(result, result)
    if (bit === "1") result = add(result, p)
  }
  return result
}
