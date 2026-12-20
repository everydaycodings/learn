// Return x so that (a * x) mod 17 = 1. The answer is a number from 1 to 16.
function inverse(a: number): number {
  for (let x = 1; x < P; x++) {
    if ((((a * x) % P) + P) % P === 1) return x
  }
  return 0
}
