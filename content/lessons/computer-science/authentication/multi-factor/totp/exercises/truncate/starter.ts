// Dynamic truncation: take 4 bytes of the 20-byte HMAC, picked by its last byte, with the top bit cleared. Return the number they make.
function truncate(digest: number[]): number {
  const offset = 0 // not finished: the last 4 bits of the last byte say where to read
  return digest[offset] // not finished: join 4 bytes, and clear the top bit of the first
}
