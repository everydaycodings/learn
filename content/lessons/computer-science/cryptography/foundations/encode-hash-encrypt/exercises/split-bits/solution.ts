// Cut a 24-bit number into four numbers from 0 to 63, top bits first.
// >> moves bits right, and & 63 keeps only the lowest six bits.
function splitBits(n: number): number[] {
  return [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63]
}
