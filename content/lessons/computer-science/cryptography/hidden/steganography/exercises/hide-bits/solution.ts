// Put bits[0] in the lowest bit of channels[0], bits[1] in channels[1], and so on. Return a new list.
// setLowBit(value, bit) is written above.
function hideBits(channels: number[], bits: number[]): number[] {
  return channels.map((value, i) => (i < bits.length ? setLowBit(value, bits[i]) : value))
}
