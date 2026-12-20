// Add up a[i] * s[i], then bring the total back onto a clock with q positions.
function dotMod(a: number[], s: number[], q: number): number {
  let total = 0
  for (let i = 0; i < a.length; i++) total += a[i] * s[i]
  return total % q
}
