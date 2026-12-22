// Return a ciphertext holding k times the number inside c.
// powmod is given above.
function scale(n: number, c: number, k: number): number {
  return powmod(c, k, n * n)
}
