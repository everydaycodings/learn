// Count the bits that differ from both the bit on their left and the bit on their right, in the same row.
// `bits` holds rows of `width` bits one after another. The first and last bit of a row never count.
function isolatedBits(bits: number[], width: number): number {
  let count = 0
  for (let i = 0; i < bits.length; i++) {
    const x = i % width
    if (x > 0 && x < width - 1) count += 0 // replace 0: count it when bits[i] differs from both neighbours
  }
  return count
}
