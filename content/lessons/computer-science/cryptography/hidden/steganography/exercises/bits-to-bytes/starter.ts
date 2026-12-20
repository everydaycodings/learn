// Turn a list of bits (top bit first) into bytes, eight bits per byte.
function bitsToBytes(bits: number[]): number[] {
  const bytes: number[] = []
  for (let k = 0; k + 8 <= bits.length; k += 8) {
    let value = 0
    // TODO: for the eight bits bits[k] to bits[k + 7], do value = value * 2 + bit
    bytes.push(value)
  }
  return bytes
}
