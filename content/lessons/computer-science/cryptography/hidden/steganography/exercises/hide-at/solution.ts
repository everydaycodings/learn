// Put bits[i] in the lowest bit of channels[order[i]]. Return a new list.
// setLowBit(value, bit) is written above.
function hideAt(channels: number[], bits: number[], order: number[]): number[] {
  const out = channels.slice()
  bits.forEach((bit, i) => {
    out[order[i]] = setLowBit(out[order[i]], bit)
  })
  return out
}
