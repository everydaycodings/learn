function rotl(x: string, n: number): string {
  const v = BigInt("0x" + x)
  const MASK = (1n << 64n) - 1n
  const r = ((v << BigInt(n)) | (v >> BigInt(64 - n))) & MASK
  return r.toString(16).padStart(16, "0")
}
