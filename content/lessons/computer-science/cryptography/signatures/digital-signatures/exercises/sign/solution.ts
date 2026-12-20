// Sign with private key d, nonce k and challenge e. add and multiply are given; G is the generator.
// Return [R.x, R.y, s].
function sign(d: number, k: number, e: number): number[] {
  const R = multiply(k, G)!
  const s = (k + e * d) % 19
  return [R[0], R[1], s]
}
