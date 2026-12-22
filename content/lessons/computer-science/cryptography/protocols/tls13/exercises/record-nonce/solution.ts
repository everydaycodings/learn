// The nonce of one record: the record number as 8 bytes, padded on the left with zeros to the IV's length, XORed with the IV.
function recordNonce(iv: number[], seq: number): number[] {
  const hi = Math.floor(seq / 2 ** 32)
  const lo = seq % 2 ** 32
  const num = [0, 0, 0, 0, hi >>> 24, hi >>> 16, hi >>> 8, hi, lo >>> 24, lo >>> 16, lo >>> 8, lo].map((x) => x & 255)
  return iv.map((b, i) => b ^ num[i])
}
