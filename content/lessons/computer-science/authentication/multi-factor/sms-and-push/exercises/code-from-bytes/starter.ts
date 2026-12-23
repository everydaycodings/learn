// Make a six-digit code from random bytes. Four bytes make a number; a number at or above 4,294,000,000 is thrown away and the next four bytes are tried.
// Return null when no block is good.
function codeFromBytes(bytes: number[]): string | null {
  for (let i = 0; i + 4 <= bytes.length; i += 4) {
    const v = bytes[i] * 2 ** 24 + bytes[i + 1] * 2 ** 16 + bytes[i + 2] * 2 ** 8 + bytes[i + 3]
    return String(v % 1000000).padStart(6, "0") // not finished: skip a number that is too big
  }
  return null
}
