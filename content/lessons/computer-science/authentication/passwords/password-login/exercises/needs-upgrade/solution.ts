// True when a stored record "$pbkdf2-sha256$i=<cost>$<salt>$<hash>" should be made again: another algorithm, or a cost below the current one.
function needsUpgrade(record: string, current: number): boolean {
  const [, algo, cost] = record.split("$")
  return algo !== "pbkdf2-sha256" || Number(cost.slice(2)) < current
}
