// Given primes p and q and a public exponent e, return [n, phi, d].
function makeKeys(p: number, q: number, e: number): number[] {
  const n = p * q
  const phi = (p - 1) * (q - 1)
  return [n, phi, modInverse(e, phi)]
}
