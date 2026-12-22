// Compare two lists of bytes without a branch on their contents: XOR each pair, OR the results together, and equal means the total is 0.
function constantEqual(a: number[], b: number[]): boolean {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    diff |= a[i] ^ b[i]
  }
  return diff === 0
}
