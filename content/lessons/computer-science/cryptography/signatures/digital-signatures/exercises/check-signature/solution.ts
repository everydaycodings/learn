// Is (R, s) a good signature for public key Q? The challenge e is given.
// add(p, q) and multiply(k, p) are given. Points are [x, y]; G is the generator.
function checkSignature(Q: number[], R: number[], e: number, s: number): boolean {
  const left = multiply(s, G)
  const right = add(R, multiply(e, Q))
  return JSON.stringify(left) === JSON.stringify(right)
}
