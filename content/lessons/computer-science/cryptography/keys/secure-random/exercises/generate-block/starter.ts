// One block of HMAC-DRBG output, then the replaced state. key and v are hex text of 32 bytes each.
// Given to you: hmacBytes(key, data), toHex(bytes) and fromHex(hex).
// Return [output, newKey, newV] as hex text.
function generateBlock(key: string, v: string): string[] {
  return [key, key, v] // replace this
}
