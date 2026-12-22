// Return the ciphertext (1 + m * n) * r^n, remainder n * n.
// powmod is given above.
function encrypt(n: number, m: number, r: number): number {
  const n2 = n * n
  return ((1 + m * n) * powmod(r, n, n2)) % n2
}
