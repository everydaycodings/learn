// Return n numbers, each +1 or -1, made from the key.
// Place i is +1 when the top bit of mix32(key + i * 0x9e3779b9) is 1, and -1 when it is 0.
// mix32 is written above.
function keyedPattern(key: number, n: number): number[] {
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    out.push(mix32(key + i * 0x9e3779b9) >>> 31 ? 1 : -1)
  }
  return out
}
