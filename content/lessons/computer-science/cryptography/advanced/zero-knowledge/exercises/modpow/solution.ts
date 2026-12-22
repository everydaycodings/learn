// Return base to the power exp, on a clock with m hours.
function modpow(base: number, exp: number, m: number): number {
  let result = 1
  for (let i = 0; i < exp; i++) result = (result * base) % m
  return result
}
