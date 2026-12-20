// Return the key as exactly 64 bytes: hash it first if it is longer than 64, then add zero bytes at the end.
// sha256(bytes) is given to you and returns 32 bytes.
function keyBlock(key: number[]): number[] {
  const k = key.length > 64 ? sha256(key) : key
  return k.concat(new Array(64 - k.length).fill(0))
}
