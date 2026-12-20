// records are "$s256$<salt hex>$<hash hex>". Try the guesses in order against each record with its own salt,
// stopping at the first hit, and return the total number of hashes computed. fromHex and saltedHash are given.
function hashesNeeded(records: string[], guesses: string[]): number {
  return 0 // replace this
}
