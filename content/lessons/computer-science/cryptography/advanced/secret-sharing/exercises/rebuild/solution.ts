function rebuild(shares: number[][], p: number): number {
  let total = 0
  shares.forEach(([xi, yi], i) => {
    let num = 1, den = 1
    shares.forEach(([xj], j) => {
      if (i !== j) {
        num = (num * xj) % p
        den = (den * (((xj - xi) % p + p) % p)) % p
      }
    })
    total = (total + ((yi * num) % p) * inverse(den, p)) % p
  })
  return total
}
