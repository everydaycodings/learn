// The table holds only the hash of the validator. Say whether the validator that came in matches it.
function matches(storedHash: string, offered: string): boolean {
  return same(sha256Hex(offered), storedHash)
}
