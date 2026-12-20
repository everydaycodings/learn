// Turn a list of bytes into a list of bits, each byte's top bit first.
function toBits(bytes: number[]): number[] {
  const bits: number[] = []
  for (const byte of bytes) {
    for (let i = 7; i >= 0; i--) {
      bits.push(0) // replace the 0
    }
  }
  return bits
}
