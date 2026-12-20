// HMAC-SHA-256. Given to you: sha256(bytes), keyBlock(key) and xorPad(block, pad).
// Inner hash: (key block XOR 0x36) then the message. Outer hash: (key block XOR 0x5c) then the inner hash.
function hmacSha256(key: number[], msg: number[]): number[] {
  const block = keyBlock(key)
  return sha256(msg) // replace this
}
