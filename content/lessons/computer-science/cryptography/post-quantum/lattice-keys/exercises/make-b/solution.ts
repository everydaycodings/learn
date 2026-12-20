// b[i] = (row i of A, dotted with s) + e[i], all on the clock of q positions.
function makeB(A: number[][], s: number[], e: number[], q: number): number[] {
  return A.map((row, i) => (((dotMod(row, s, q) + e[i]) % q) + q) % q)
}
