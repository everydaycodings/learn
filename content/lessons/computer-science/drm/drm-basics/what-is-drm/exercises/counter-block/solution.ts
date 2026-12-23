// Return the 16-byte counter block as 32 hex characters: the 8-byte IV, then n as 8 bytes, most significant byte first.
function counterBlock(ivHex: string, n: number): string {
  return ivHex + n.toString(16).padStart(16, "0")
}
