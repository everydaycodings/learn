// sk[i] is the pair of secrets for bit position i. Return the secrets that sign these bits: one per position.
function reveal(sk: string[][], bits: number[]): string[] {
  return bits.map((b, i) => sk[i][b])
}
