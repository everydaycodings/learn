// Read the hidden bytes: a 16-bit length n, then n bytes, all in the lowest bits.
// bitsToBytes(bits) is written above.
function reveal(channels: number[]): number[] {
  let n = 0
  for (let i = 0; i < 16; i++) n = n * 2 + (channels[i] & 1)
  const bits = channels.slice(16, 16 + n * 8).map((v) => v & 1)
  return bitsToBytes(bits)
}
