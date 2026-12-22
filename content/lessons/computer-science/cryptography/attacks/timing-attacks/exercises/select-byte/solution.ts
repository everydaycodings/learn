// Pick a when flag is 1 and b when flag is 0, with no if: build a mask of all ones or all zeros and use XOR and AND.
function selectByte(flag: number, a: number, b: number): number {
  const mask = (0 - flag) & 255
  return b ^ ((a ^ b) & mask)
}
