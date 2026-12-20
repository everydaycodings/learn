// One ChaCha quarter-round on four 32-bit words. rotl32 is written for you.
function quarterRound(a: number, b: number, c: number, d: number): number[] {
  a = (a + b) >>> 0 // add, and wrap at 32 bits
  d = rotl32(d ^ a, 16) // xor, then rotate
  c = (c + d) >>> 0
  b = rotl32(b ^ c, 12)
  a = (a + b) >>> 0
  d = rotl32(d ^ a, 8)
  c = (c + d) >>> 0
  b = rotl32(b ^ c, 7)
  return [a, b, c, d]
}
