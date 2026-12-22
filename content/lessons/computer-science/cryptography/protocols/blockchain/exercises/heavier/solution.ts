// Each list holds the difficulty (zero bits) of every block in a chain. Return "a", "b" or "tie" for the chain with more total work.
// A block with k zero bits took on average 2 to the power k tries.
function heavier(a: number[], b: number[]): string {
  const work = (ks: number[]) => ks.reduce((sum, k) => sum + 2 ** k, 0)
  return work(a) > work(b) ? "a" : work(a) < work(b) ? "b" : "tie"
}
