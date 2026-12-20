// Solve A·s = b on the clock of q positions, using the first n rows (n = number of columns).
function solveExact(A: number[][], b: number[], q: number): number[] {
  const n = A[0].length
  const m = A.slice(0, n).map((row, i) => [...row, b[i]]) // each row followed by its b
  for (let c = 0; c < n; c++) {
    let p = c
    while (m[p][c] % q === 0) p++ // 1. swap up a row with a non-zero entry in column c
    ;[m[c], m[p]] = [m[p], m[c]]
    const k = inverse(m[c][c], q)
    m[c] = m[c].map((x) => (x * k) % q) // 2. the entry becomes 1
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = m[r][c]
      m[r] = m[r].map((x, j) => (((x - f * m[c][j]) % q) + q) % q) // 3. column c is 0 elsewhere
    }
  }
  return m.map((row) => row[n]) // the last column holds s
}
