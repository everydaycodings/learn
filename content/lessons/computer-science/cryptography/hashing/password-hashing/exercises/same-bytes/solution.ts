// True when a and b are lists of the same bytes. Do not stop at the first difference.
function sameBytes(a: number[], b: number[]): boolean {
  let d = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] ?? 0) ^ (b[i] ?? 0)
  return d === 0
}
