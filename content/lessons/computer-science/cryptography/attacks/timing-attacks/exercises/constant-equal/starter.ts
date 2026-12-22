// Compare two lists of bytes without a branch on their contents: XOR each pair, OR the results together, and equal means the total is 0.
function constantEqual(a: number[], b: number[]): boolean {
  let diff = 0 // not finished: a list that is a prefix of the other must not count as equal. What should diff start from?
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    diff |= a[i] ^ b[i]
  }
  return diff === 0
}
