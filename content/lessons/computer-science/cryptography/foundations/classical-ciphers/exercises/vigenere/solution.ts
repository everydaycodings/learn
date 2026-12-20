// Lock (or unlock, when decrypt is true) the capital letters of text with a repeating keyword. Others stay as they are.
function vigenere(text: string, key: string, decrypt: boolean): string {
  let out = ""
  let used = 0 // letters locked so far
  for (const ch of text) {
    if (ch >= "A" && ch <= "Z") {
      const k = key.charCodeAt(used % key.length) - 65
      out += shiftLetter(ch, decrypt ? -k : k)
      used++
    } else {
      out += ch
    }
  }
  return out
}
