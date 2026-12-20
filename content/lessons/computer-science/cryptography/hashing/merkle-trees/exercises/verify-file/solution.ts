// Return true if the text, climbed up the proof, reaches this root.
// proof is a list of [sibling hash, "left" or "right"], from the leaf up. leafHash and nodeHash are given above.
function verifyFile(text: string, proof: [string, string][], root: string): boolean {
  let h = leafHash(text)
  for (const [sibling, side] of proof) {
    h = side === "left" ? nodeHash(sibling, h) : nodeHash(h, sibling)
  }
  return h === root
}
