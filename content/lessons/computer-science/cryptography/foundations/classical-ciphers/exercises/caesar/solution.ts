// Shift every capital letter by k. Spaces, digits and punctuation stay as they are.
function caesar(text: string, k: number): string {
  let out = ""
  for (const ch of text) out += ch >= "A" && ch <= "Z" ? shiftLetter(ch, k) : ch
  return out
}
