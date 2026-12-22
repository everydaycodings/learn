// Given to you: the group (q = 11) and modpow(base, exp, m), the power on a clock with m hours.
const Q = 11
function modpow(base: number, exp: number, m: number): number {
  let result = 1
  base %= m
  for (; exp > 0; exp >>= 1) {
    if (exp & 1) result = (result * base) % m
    base = (base * base) % m
  }
  return result
}
