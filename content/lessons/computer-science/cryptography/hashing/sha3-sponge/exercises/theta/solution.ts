function theta(state: string[]): string[] {
  const a = state.map(lane)
  const c = [0, 1, 2, 3, 4].map((x) => a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20])
  const d = [0, 1, 2, 3, 4].map((x) => c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1))
  return a.map((l, i) => hexlane(l ^ d[i % 5]))
}
