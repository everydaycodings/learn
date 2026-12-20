// Move one capital letter k places along the alphabet, wrapping from Z round to A. k can be negative.
function shiftLetter(ch: string, k: number): string {
  const n = ch.charCodeAt(0) - 65 // A is 0, Z is 25
  return String.fromCharCode(65 + (((n + k) % 26) + 26) % 26)
}
