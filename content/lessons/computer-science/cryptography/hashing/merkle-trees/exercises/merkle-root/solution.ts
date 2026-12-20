// Return the root of the tree for these files, as hex.
// leafHash, nodeHash and nextLevel are given above.
function merkleRoot(texts: string[]): string {
  let level = texts.map(leafHash)
  while (level.length > 1) level = nextLevel(level)
  return level[0]
}
