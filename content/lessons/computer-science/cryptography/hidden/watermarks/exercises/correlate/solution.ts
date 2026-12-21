// Multiply a[i] by b[i] for every place, and add up the products.
function correlate(a: number[], b: number[]): number {
  let total = 0
  for (let i = 0; i < a.length; i++) {
    total += a[i] * b[i]
  }
  return total
}
