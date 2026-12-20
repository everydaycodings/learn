// Given: the inverse of a on the clock, the number that multiplies with a to give 1 (0 if there is none).
function inverse(a: number, q: number): number {
  for (let x = 1; x < q; x++) if ((a * x) % q === 1) return x
  return 0
}
