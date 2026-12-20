// The biggest whole number that divides both a and b. For 12 and 8 it is 4.
function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b]
  return a
}
