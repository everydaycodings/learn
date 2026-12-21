function evaluate(coefs: number[], x: number, p: number): number {
  let y = 0
  for (const c of [...coefs].reverse()) y = (y * x + c) % p
  return y
}
