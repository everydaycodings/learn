// True when a stored record "$pbkdf2-sha256$i=<cost>$<salt>$<hash>" should be made again: another algorithm, or a cost below the current one.
function needsUpgrade(record: string, current: number): boolean {
  const [, algo, cost] = record.split("$")
  return false // not finished: the cost is the number after "i=" in the third piece
}
