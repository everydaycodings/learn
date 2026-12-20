// Return the hash of a pair: SHA-256 of the byte 1, the left hash's bytes, then the right hash's bytes, as hex.
// sha256, fromHex and toHex are given above.
function nodeHash(left: string, right: string): string {
  return toHex(sha256([1, ...fromHex(left), ...fromHex(right)]))
}
