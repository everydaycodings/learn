// Solve A·s = b on the clock of q positions, using the first n rows (n = number of columns).
function solveExact(A: number[][], b: number[], q: number): number[] {
  const n = A[0].length
  const m = A.slice(0, n).map((row, i) => [...row, b[i]]) // each row followed by its b
  for (let c = 0; c < n; c++) {
    // 1. swap up a row with a non-zero entry in column c
    // 2. multiply that row by the inverse of the entry, so the entry becomes 1
    // 3. subtract multiples of it from every other row, so column c is 0 elsewhere
  }
  return m.map((row) => row[n]) // the last column holds s
}
