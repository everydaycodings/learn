// Return the ciphertext (1 + m * n) * r^n, remainder n * n.
// powmod is given above.
function encrypt(n: number, m: number, r: number): number {
  const n2 = n * n
  return 0 // not finished: multiply (1 + m * n) by r to the n (mod n2), then keep the remainder mod n2
}
