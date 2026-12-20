function chi(state: string[]): string[] {
  const b = state.map(lane)
  return b.map((l, i) => {
    const row = i - (i % 5), x = i % 5
    return hexlane(l ^ (~b[row + ((x + 1) % 5)] & MASK & b[row + ((x + 2) % 5)]))
  })
}
