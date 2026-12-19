// Multiply a byte by 2 in AES's arithmetic. The answer is a byte, 0 to 255.
function xtime(b: number): number {
  return b << 1 // not finished: what if the top bit falls off?
}
