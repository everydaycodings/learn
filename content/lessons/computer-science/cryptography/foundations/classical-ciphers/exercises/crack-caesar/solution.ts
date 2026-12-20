// The shift that was used to lock a Caesar message: try all 26 and keep the one that looks most like English.
function crackCaesar(text: string): number {
  const counts = countLetters(text)
  let best = 0
  let bestScore = -1
  for (let shift = 0; shift < 26; shift++) {
    const score = scoreShift(counts, shift)
    if (score > bestScore) { best = shift; bestScore = score }
  }
  return best
}
