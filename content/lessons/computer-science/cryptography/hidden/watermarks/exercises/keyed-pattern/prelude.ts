// A scrambler for 32-bit numbers (it is in the lesson's listing).
function mix32(x: number): number {
  x = x >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}
