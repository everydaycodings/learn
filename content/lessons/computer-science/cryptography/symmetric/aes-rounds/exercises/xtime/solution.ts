// Multiply a byte by 2 in AES's arithmetic. The answer is a byte, 0 to 255.
function xtime(b: number): number {
  return ((b << 1) ^ (b & 0x80 ? 0x1b : 0)) & 0xff
}
