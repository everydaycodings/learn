// Add the chosen rows of A (that is u) and of b (that is v). A bit of 1 turns v half way round the clock.
// Return [u, v].
function encryptBit(A: number[][], b: number[], bit: number, rows: number[], q: number): [number[], number] {
  const u = [0, 0, 0, 0]
  let v = bit * Math.floor(q / 2)
  for (let i = 0; i < A.length; i++) {
    if (!rows[i]) continue
    for (let j = 0; j < 4; j++) u[j] += A[i][j]
    v += b[i]
  }
  return [u.map((x) => x % q), v % q]
}
