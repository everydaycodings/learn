// Rotate the 32-bit number x left by n places (0 < n < 32). Bits that fall off the left come back on the right.
// In TypeScript: << shifts left, >>> shifts right treating x as unsigned, | glues the halves together.
function rotl32(x: number, n: number): number {
  return ((x << n) | (x >>> (32 - n))) >>> 0
}
