// leaf and path are hex hashes. path[h] is the sibling at level h, bottom first. index is the leaf's position (0 is the leftmost).
// Return the root the verifier computes. nodeHash is given above.
function climb(leaf: string, path: string[], index: number): string {
  let cur = leaf
  for (let h = 0; h < path.length; h++) cur = ((index >> h) & 1) === 0 ? nodeHash(cur, path[h]) : nodeHash(path[h], cur)
  return cur
}
