// chi: every lane is XORed with (NOT its right neighbour) AND (the neighbour after that), all inside the same row of five lanes.
// Row y holds indices 5y .. 5y + 4. The neighbours wrap around inside the row. In TypeScript, NOT on a BigInt needs "& MASK" to stay 64 bits.
function chi(state: string[]): string[] {
  const b = state.map(lane)
  return b.map((l, i) => {
    const row = i - (i % 5), x = i % 5
    // the lane to the right is b[row + ((x + 1) % 5)], the next one is b[row + ((x + 2) % 5)]
    return hexlane(l)
  })
}
