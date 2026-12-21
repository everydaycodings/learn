function makeShares(secret: number, coefs: number[], n: number, p: number): number[][] {
  return Array.from({ length: n }, (_, i) => [i + 1, evaluate([secret, ...coefs], i + 1, p)])
}
