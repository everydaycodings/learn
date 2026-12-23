// The table holds only the hash of the validator. Say whether the validator that came in matches it.
function matches(storedHash: string, offered: string): boolean {
  return same(offered, storedHash) // not finished: the table holds a hash, so hash what came in first
}
