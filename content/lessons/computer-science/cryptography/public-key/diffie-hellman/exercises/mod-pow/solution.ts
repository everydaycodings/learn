// base to the power exp, then the remainder after dividing by p. Keep every number below p.
function modPow(base: number, exp: number, p: number): number {
  let result = 1
  base %= p
  while (exp) {
    if (exp & 1) result = (result * base) % p
    base = (base * base) % p
    exp >>= 1
  }
  return result
}
