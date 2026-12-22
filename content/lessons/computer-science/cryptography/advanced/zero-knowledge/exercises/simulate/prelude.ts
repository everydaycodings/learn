// Given to you: the group (p = 23, q = 11, g = 4) and modpow(base, exp, m), the power on a clock with m hours.
const P = 23, Q = 11, G = 4
function modpow(base: number, exp: number, m: number): number {
  let result = 1
  base %= m
  for (; exp > 0; exp >>= 1) {
    if (exp & 1) result = (result * base) % m
    base = (base * base) % m
  }
  return result
}
