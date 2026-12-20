// Return the leaf hash of a file: SHA-256 of the byte 0, then the text, as hex.
// sha256, utf8 and toHex are given above.
function leafHash(text: string): string {
  return toHex(sha256([0, ...utf8(text)]))
}
