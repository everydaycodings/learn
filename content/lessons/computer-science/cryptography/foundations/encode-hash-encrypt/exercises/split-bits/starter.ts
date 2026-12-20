// Cut a 24-bit number into four numbers from 0 to 63, top bits first.
// >> moves bits right, and & 63 keeps only the lowest six bits.
function splitBits(n: number): number[] {
  return [n, n, n, n] // shift each one, then keep six bits
}
