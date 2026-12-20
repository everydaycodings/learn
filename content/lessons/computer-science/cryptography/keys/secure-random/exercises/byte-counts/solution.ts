// For each answer 0..m-1, how many of the 256 byte values give it when you take byte % m?
function byteCounts(m: number): number[] {
  const counts = new Array<number>(m).fill(0)
  for (let b = 0; b < 256; b++) counts[b % m] += 1
  return counts
}
