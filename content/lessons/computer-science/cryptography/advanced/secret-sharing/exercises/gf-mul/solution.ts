function gfMul(a: number, b: number): number {
  let r = 0
  for (let i = 0; i < 8; i++) {
    if (b & 1) r ^= a
    const top = a & 0x80
    a = (a << 1) & 0xff
    if (top) a ^= 0x1b
    b >>= 1
  }
  return r
}
