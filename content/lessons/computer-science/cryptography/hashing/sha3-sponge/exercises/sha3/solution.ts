function sha3_256(msg: number[]): string {
  const rate = 136
  let a: bigint[] = new Array(25).fill(0n)
  const p = pad(msg, rate, 0x06)
  for (let off = 0; off < p.length; off += rate) {
    for (let i = 0; i < rate; i++) a[i >> 3] ^= BigInt(p[off + i]) << BigInt(8 * (i & 7))
    a = keccakF(a)
  }
  let out = ""
  for (let i = 0; i < 32; i++) out += Number((a[i >> 3] >> BigInt(8 * (i & 7))) & 0xffn).toString(16).padStart(2, "0")
  return out
}
