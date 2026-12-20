// records are "$s256$<salt hex>$<hash hex>". Try the guesses in order against each record with its own salt,
// stopping at the first hit, and return the total number of hashes computed. fromHex and saltedHash are given.
function hashesNeeded(records: string[], guesses: string[]): number {
  let total = 0
  for (const record of records) {
    const [, , saltHex, hash] = record.split("$")
    for (const guess of guesses) {
      total += 1
      if (saltedHash(fromHex(saltHex), guess) === hash) break
    }
  }
  return total
}
