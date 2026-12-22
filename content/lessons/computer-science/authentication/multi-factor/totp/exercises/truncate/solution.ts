// Dynamic truncation: take 4 bytes of the 20-byte HMAC, picked by its last byte, with the top bit cleared. Return the number they make.
function truncate(digest: number[]): number {
  const offset = digest[digest.length - 1] & 0x0f
  return (((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3]) >>> 0
}
