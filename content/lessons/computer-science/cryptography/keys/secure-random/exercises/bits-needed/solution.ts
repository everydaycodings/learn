// How many bits does it take to name one of n equally likely choices? The smallest b with 2^b >= n.
function bitsNeeded(n: number): number {
  let bits = 0
  let possibilities = 1
  while (possibilities < n) {
    possibilities *= 2
    bits += 1
  }
  return bits
}
