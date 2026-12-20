// Given: the dot product on a clock from the last exercise.
function dotMod(a: number[], s: number[], q: number): number {
  let total = 0
  for (let i = 0; i < a.length; i++) total += a[i] * s[i]
  return total % q
}
