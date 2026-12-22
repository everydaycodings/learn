// Return true when two tags (lists of bytes) are equal. Look at every byte and never stop early, so the time does not show where they differ.
function sameTag(a: number[], b: number[]): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a[i] ^ b[i]
  return diff === 0
}
