// Given to you: gcd(a, b) is the biggest number that divides both a and b.
function gcd(a: number, b: number): number {
  while (b !== 0) {
    const t = a % b
    a = b
    b = t
  }
  return a
}
