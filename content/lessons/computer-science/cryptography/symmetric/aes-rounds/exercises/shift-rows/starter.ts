// Row r of the state slides r columns to the left, wrapping around.
// The state is column by column: the byte at (row, col) is at index 4 * col + row.
function shiftRows(state: number[]): number[] {
  const out = new Array<number>(16)
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[4 * col + row] = state[4 * col + row] // not finished: take it from another column
    }
  }
  return out
}
