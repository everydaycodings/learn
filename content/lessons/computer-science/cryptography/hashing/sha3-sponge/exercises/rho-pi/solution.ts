function rhoPi(state: string[]): string[] {
  const a = state.map(lane)
  const b: bigint[] = new Array(25).fill(0n)
  for (let x = 0; x < 5; x++)
    for (let y = 0; y < 5; y++) b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(a[x + 5 * y], RHO[x + 5 * y])
  return b.map(hexlane)
}
