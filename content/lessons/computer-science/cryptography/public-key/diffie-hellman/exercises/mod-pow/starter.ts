// base to the power exp, then the remainder after dividing by p. Keep every number below p.
function modPow(base: number, exp: number, p: number): number {
  return (base * exp) % p // not finished: this multiplies, it does not raise to a power
}
