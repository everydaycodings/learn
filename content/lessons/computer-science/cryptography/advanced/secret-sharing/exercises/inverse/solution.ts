function inverse(a: number, p: number): number {
  let r = 1
  for (let i = 0; i < p - 2; i++) r = (r * a) % p
  return r
}
