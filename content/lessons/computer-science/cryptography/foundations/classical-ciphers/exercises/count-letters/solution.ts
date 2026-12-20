// How many times each letter A to Z appears: a list of 26 numbers, A first. Ignore everything else.
function countLetters(text: string): number[] {
  const counts = new Array(26).fill(0)
  for (const ch of text) if (ch >= "A" && ch <= "Z") counts[ch.charCodeAt(0) - 65]++
  return counts
}
