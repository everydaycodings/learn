// Caesar and Vigenere on capital letters. For learning only: both are easy to break.

// @step shift
function shiftLetter(ch: string, k: number): string {
  const n = ch.charCodeAt(0) - 65 // @note A is 0, B is 1, and Z is 25.
  return String.fromCharCode(65 + (((n + k) % 26) + 26) % 26) // @note Add the shift, wrap round after Z with % 26, and turn the number back into a letter. The extra + 26 keeps a negative shift positive.
}
// @end

// @step cipher
function vigenere(text: string, key: string, decrypt = false): string {
  let out = ""
  let used = 0
  for (const ch of text) {
    if (ch >= "A" && ch <= "Z") {
      const k = key.charCodeAt(used % key.length) - 65 // @note The key letter for this message letter. A means 0, so key A changes nothing.
      out += shiftLetter(ch, decrypt ? -k : k) // @note Unlocking is locking with the opposite shift.
      used++ // @note The key moves on only when a letter was locked, so spaces do not use up key letters.
    } else {
      out += ch
    }
  }
  return out
}
// @end

// @step demo
const message = "MEET ME AT NOON"
const key = "RIVER"
const locked = vigenere(message, key)
console.log("message   :", message)
console.log("key       :", key)
console.log("locked    :", locked)
console.log("unlocked  :", vigenere(locked, key, true))
console.log("caesar 3  :", vigenere(message, "D")) // @note A key of one letter is a Caesar cipher. D is 3.
console.log("shift 3   :", Array.from(message, (c) => (c === " " ? c : shiftLetter(c, 3))).join(""))
// @end
