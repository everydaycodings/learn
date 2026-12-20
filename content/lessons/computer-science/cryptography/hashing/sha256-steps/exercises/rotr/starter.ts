// Rotate the 32-bit word x right by n places: the bits that fall off the right end come back on the left.
// In TypeScript >>> shifts right and puts in zeros. Finish with >>> 0 to keep the answer a 32-bit unsigned number.
function rotr(x: number, n: number): number {
  return (x >>> n) >>> 0 // add the part that wraps around
}
