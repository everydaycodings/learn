// The protected bytes of one sample use one keystream, end to end. Return [block, byte] for where subsample k's protected bytes start
// in it: the keystream is cut in 16-byte blocks, so block = bytes before it divided by 16 (rounded down), byte = the remainder.
function keystreamStart(subsamples: number[][], k: number): number[] {
  const before = subsamples.slice(0, k).reduce((a, [, prot]) => a + prot, 0)
  return [Math.floor(before / 16), before % 16]
}
