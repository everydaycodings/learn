// Return a ciphertext holding the sum of the numbers inside c1 and c2.
function add(n: number, c1: number, c2: number): number {
  return (c1 * c2) % (n * n)
}
