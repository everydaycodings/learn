function rotl32(x: number, n: number): number {
  return ((x << n) | (x >>> (32 - n))) >>> 0
}
function quarterRound(a: number, b: number, c: number, d: number): number[] {
  a = (a + b) >>> 0
  d = rotl32(d ^ a, 16)
  c = (c + d) >>> 0
  b = rotl32(b ^ c, 12)
  a = (a + b) >>> 0
  d = rotl32(d ^ a, 8)
  c = (c + d) >>> 0
  b = rotl32(b ^ c, 7)
  return [a, b, c, d]
}
