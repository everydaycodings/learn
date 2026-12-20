// SHA3-256: pad with suffix 0x06 and rate 136, XOR each block into the first 136 bytes of the state, stir it with keccakF, and read the first 32 bytes.
// pad(msg, rate, suffix) and keccakF(lanes) are written for you. A lane is a BigInt here; byte i of a block goes into lane i >> 3, shifted left by 8 * (i & 7).
function sha3_256(msg: number[]): string {
  const rate = 136
  let a: bigint[] = new Array(25).fill(0n)
  const p = pad(msg, rate, 0x06)
  // for each block of `rate` bytes: XOR its bytes into a, then a = keccakF(a)
  // finally read the first 32 bytes of a, least significant byte of each lane first, as hex
  return ""
}
