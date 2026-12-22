// Return [n, lam, mu]: n = p * q, lam = the least common multiple of p - 1 and q - 1, and mu = the number with lam * mu leaving remainder 1 when divided by n.
// gcd is given above.
function keygen(p: number, q: number): number[] {
  const n = p * q
  const lam = ((p - 1) * (q - 1)) / gcd(p - 1, q - 1)
  let mu = 1
  while ((lam * mu) % n !== 1) mu++
  return [n, lam, mu]
}
