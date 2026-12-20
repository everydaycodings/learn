// The d with a·d leaving remainder 1 when divided by m, or -1 if there is none.
function modInverse(a: number, m: number): number {
  let [oldR, r] = [a, m]
  let [oldX, x] = [1, 0]
  while (r) {
    const q = Math.floor(oldR / r)
    ;[oldR, r] = [r, oldR - q * r]
    ;[oldX, x] = [x, oldX - q * x]
  }
  return oldR === 1 ? ((oldX % m) + m) % m : -1
}
