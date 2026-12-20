// One block of HMAC-DRBG output, then the replaced state. key and v are hex text of 32 bytes each.
// Given to you: hmacBytes(key, data), toHex(bytes) and fromHex(hex).
// Return [output, newKey, newV] as hex text.
function generateBlock(key: string, v: string): string[] {
  const k = fromHex(key)
  const out = hmacBytes(k, fromHex(v))
  const newKey = hmacBytes(k, [...out, 0x00])
  const newV = hmacBytes(newKey, out)
  return [toHex(out), toHex(newKey), toHex(newV)]
}
