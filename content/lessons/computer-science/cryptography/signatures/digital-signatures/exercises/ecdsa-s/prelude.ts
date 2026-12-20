const N = 19 // the order of G: every number here lives on a clock of 19
const mod = (a: number, m: number) => ((a % m) + m) % m // JavaScript keeps the minus sign, so this fixes it
function inverse(a: number): number { // the x with a * x = 1 on the clock of 19
  for (let x = 1; x < N; x++) if (mod(a * x, N) === 1) return x
  throw new Error("no inverse")
}
