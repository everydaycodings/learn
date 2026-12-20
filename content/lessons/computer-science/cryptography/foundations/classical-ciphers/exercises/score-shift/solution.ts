// How well do these ciphertext letter counts fit English if the shift was `shift`? Higher is better.
function scoreShift(counts: number[], shift: number): number {
  let total = 0
  for (let i = 0; i < 26; i++) total += counts[(i + shift) % 26] * ENGLISH[i]
  return total
}
