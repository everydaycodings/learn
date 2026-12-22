// Return true when the last block (16 bytes) ends in valid PKCS#7 padding: the last byte N is 1 to 16, and the last N bytes are all N.
function validPadding(block: number[]): boolean {
  const n = block[15]
  if (n < 1 || n > 16) return false
  return block.slice(16 - n).every((b) => b === n)
}
