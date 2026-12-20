// Alice's side: the capsule
// Given to you: modPow(base, exp, m), and the constants P (the clock, 23) and G (the base, 5).
function encapsulate(pkR: number, e: number): number[] {
  return [modPow(G, e, P), modPow(pkR, e, P)]
}
