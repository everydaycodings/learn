// Pick a when flag is 1 and b when flag is 0, with no if: build a mask of all ones or all zeros and use XOR and AND.
function selectByte(flag: number, a: number, b: number): number {
  const mask = 0 // not finished: the mask must be 255 (all eight bits set) for flag 1 and 0 for flag 0. 0 - flag gives -1 or 0. Keep the low 8 bits.
  return b ^ ((a ^ b) & mask)
}
