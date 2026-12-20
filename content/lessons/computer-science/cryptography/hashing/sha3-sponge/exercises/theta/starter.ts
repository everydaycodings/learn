// theta: work out the parity of each column, then XOR into every lane the parity of the column to its left and of the column to its right, turned left by one bit.
// The state is 25 hex strings. Lane (x, y) is at index x + 5 * y, so column x is indices x, x+5, x+10, x+15, x+20.
function theta(state: string[]): string[] {
  const a = state.map(lane)
  const c = [0, 1, 2, 3, 4].map((x) => 0n) // c[x]: the five lanes of column x XORed together
  const d = [0, 1, 2, 3, 4].map((x) => 0n) // d[x]: c[x - 1] XOR (c[x + 1] turned left by 1). Use % 5 to wrap around
  return a.map((l, i) => hexlane(l ^ d[i % 5])) // every lane of column x is XORed with d[x]
}
