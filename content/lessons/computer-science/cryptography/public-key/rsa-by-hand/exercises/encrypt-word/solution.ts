// word is capital letters only. A = 1 up to Z = 26. Return one number per letter.
function encryptWord(word: string, n: number, e: number): number[] {
  return [...word].map((c) => modPow(c.charCodeAt(0) - 64, e, n))
}
