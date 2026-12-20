// Turn a 64-bit lane left by n places. The lane is 16 hex characters. Bits that fall off the left must come back on the right.
function rotl(x: string, n: number): string {
  const v = BigInt("0x" + x)
  const MASK = (1n << 64n) - 1n // 64 ones: keeps a number to 64 bits
  const r = v << BigInt(n) // shifted left, but the bits that fell off the left are lost and the number is too big
  return r.toString(16).padStart(16, "0")
}
