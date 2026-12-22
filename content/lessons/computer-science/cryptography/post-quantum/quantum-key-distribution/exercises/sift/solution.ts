// Keep Alice's bits at the positions where her basis and Bob's basis are the same.
function sift(bits: number[], aBases: number[], bBases: number[]): number[] {
  const kept: number[] = []
  for (let i = 0; i < bits.length; i++) {
    if (aBases[i] === bBases[i]) kept.push(bits[i])
  }
  return kept
}
