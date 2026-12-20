const P = 17, A = 2 // the clock has 17 hours; A is the 2 in y² = x³ + 2x + 2
function inverse(a: number): number {
  for (let x = 1; x < P; x++) if ((((a * x) % P) + P) % P === 1) return x
  throw new Error("no inverse")
}
