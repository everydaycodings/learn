// rho and pi together: lane (x, y) is turned left by RHO[x + 5 * y] bits and moved to position (y, 2x + 3y mod 5).
function rhoPi(state: string[]): string[] {
  const a = state.map(lane)
  const b: bigint[] = new Array(25).fill(0n)
  for (let x = 0; x < 5; x++)
    for (let y = 0; y < 5; y++) {
      // turn a[x + 5 * y] with rotl64, and store it in b at index y + 5 * ((2 * x + 3 * y) % 5)
    }
  return b.map(hexlane)
}
