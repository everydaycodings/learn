// True when the two byte lists are identical. Do not return early: look at every byte, so the time does not depend on where they differ.
function sameTag(a: number[], b: number[]): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a[i] ^ b[i]
  return diff === 0
}
