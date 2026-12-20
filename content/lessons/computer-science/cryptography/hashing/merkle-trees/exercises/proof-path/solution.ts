// Return the proof for the file at this index: a list of [sibling hash, "left" or "right"], starting at the leaf and going up.
// The word says which side the sibling is on. leafHash and nextLevel are given above.
function proofFor(texts: string[], index: number): [string, string][] {
  let level = texts.map(leafHash)
  let i = index
  const steps: [string, string][] = []
  while (level.length > 1) {
    const sibling = i % 2 === 0 ? i + 1 : i - 1
    if (sibling < level.length) steps.push([level[sibling], sibling < i ? "left" : "right"])
    i = Math.floor(i / 2)
    level = nextLevel(level)
  }
  return steps
}
