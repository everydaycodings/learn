// Turn a list of bits (top bit first) into bytes, eight bits per byte.
function bitsToBytes(bits: number[]): number[] {
  const bytes: number[] = []
  for (let k = 0; k + 8 <= bits.length; k += 8) {
    let value = 0
    for (let i = 0; i < 8; i++) value = value * 2 + bits[k + i]
    bytes.push(value)
  }
  return bytes
}
