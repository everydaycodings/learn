// Alice has secret a, Bob has secret b. Return [A, B, aliceResult, bobResult].
function agree(g: number, p: number, a: number, b: number): number[] {
  const A = modPow(g, a, p)
  const B = modPow(g, b, p)
  return [A, B, modPow(B, a, p), modPow(A, b, p)]
}
