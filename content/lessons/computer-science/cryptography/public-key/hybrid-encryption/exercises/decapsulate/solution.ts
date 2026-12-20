// Bob's side: open the capsule
// Given to you: modPow(base, exp, m), and the constants P (the clock, 23) and G (the base, 5).
function decapsulate(enc: number, sk: number): number | null {
  if (enc < 2 || enc > P - 2) return null
  return modPow(enc, sk, P)
}
