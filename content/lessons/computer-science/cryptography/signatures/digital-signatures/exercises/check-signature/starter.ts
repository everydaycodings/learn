// Is (R, s) a good signature for public key Q? The challenge e is given.
// add(p, q) and multiply(k, p) are given. Points are [x, y]; G is the generator.
function checkSignature(Q: number[], R: number[], e: number, s: number): boolean {
  // left side: s times G
  // right side: R plus e times Q
  return false
}
