function inverse(a: number, p: number): number {
  let r = 1, b = a % p
  for (let e = p - 2; e > 0; e = Math.floor(e / 2)) { if (e % 2) r = (r * b) % p; b = (b * b) % p }
  return r
}
