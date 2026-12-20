// English letter frequencies, A to Z, in parts per thousand (Lewand, Cryptological Mathematics).
const ENGLISH: number[] = [82, 15, 28, 43, 127, 22, 20, 61, 70, 2, 8, 40, 24, 67, 75, 19, 2, 60, 63, 91, 28, 10, 24, 2, 20, 1]

function countLetters(text: string): number[] {
  const counts = new Array(26).fill(0)
  for (const ch of text) if (ch >= "A" && ch <= "Z") counts[ch.charCodeAt(0) - 65]++
  return counts
}

function scoreShift(counts: number[], shift: number): number {
  let total = 0
  for (let i = 0; i < 26; i++) total += counts[(i + shift) % 26] * ENGLISH[i]
  return total
}
