// base to the power exp, then the remainder after dividing by n. Keep every number below n.
function modPow(base: number, exp: number, n: number): number {
  return (base * exp) % n // not finished: this multiplies, it does not raise to a power
}
