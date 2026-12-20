// base to the power exp, then the remainder after dividing by n. Keep every number below n.
function modPow(base: number, exp: number, n: number): number {
  let result = 1
  base %= n
  while (exp) {
    if (exp & 1) result = (result * base) % n
    base = (base * base) % n
    exp >>= 1
  }
  return result
}
