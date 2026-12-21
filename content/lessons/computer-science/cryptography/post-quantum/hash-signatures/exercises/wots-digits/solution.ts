// bits is the digest (0s and 1s), w the chain length (4 or 16), len2 the number of checksum digits.
// Return the digest as base-w digits, followed by the checksum digits.
function wotsDigits(bits: number[], w: number, len2: number): number[] {
  const lg = Math.log2(w)
  const digits: number[] = []
  for (let i = 0; i < bits.length; i += lg) digits.push(bits.slice(i, i + lg).reduce((t, b) => t * 2 + b, 0))
  let sum = digits.reduce((t, d) => t + (w - 1 - d), 0)
  const check: number[] = []
  for (let i = 0; i < len2; i++) {
    check.unshift(sum % w)
    sum = Math.floor(sum / w)
  }
  return [...digits, ...check]
}
