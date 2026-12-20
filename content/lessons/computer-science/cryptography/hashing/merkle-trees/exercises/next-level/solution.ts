// Take a list of hashes and return the list one level up.
// Neighbours are paired, and a hash with no partner goes up unchanged. nodeHash is given above.
function nextLevel(hashes: string[]): string[] {
  const up: string[] = []
  for (let i = 0; i < hashes.length; i += 2) {
    up.push(i + 1 < hashes.length ? nodeHash(hashes[i], hashes[i + 1]) : hashes[i])
  }
  return up
}
