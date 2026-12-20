function order(g: number, p: number): number {
  let x = g % p, k = 1
  while (x !== 1) {
    x = (x * g) % p
    k++
  }
  return k
}
