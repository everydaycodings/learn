// rows is a list of [user, hash]. Return the groups of two or more users whose hashes are equal,
// each group a list of names, in the order the hashes first appear.
function sharedHashes(rows: string[][]): string[][] {
  const byHash = new Map<string, string[]>()
  for (const [name, hash] of rows) byHash.set(hash, [...(byHash.get(hash) ?? []), name])
  return [...byHash.values()].filter((names) => names.length > 1)
}
