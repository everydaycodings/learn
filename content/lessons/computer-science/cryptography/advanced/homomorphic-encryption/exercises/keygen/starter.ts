// Return [n, lam, mu]: n = p * q, lam = the least common multiple of p - 1 and q - 1, and mu = the number with lam * mu leaving remainder 1 when divided by n.
// gcd is given above.
function keygen(p: number, q: number): number[] {
  const n = p * q
  const lam = 0 // not finished: the least common multiple is a * b divided by gcd(a, b)
  const mu = 0 // not finished: try 1, 2, 3 ... until lam * mu leaves remainder 1 divided by n
  return [n, lam, mu]
}
