// n is the product of two different primes. Return them as [smaller, larger].
function crack(n: number): number[] {
  for (let f = 2; f * f <= n; f++) {
    if (n % f === 0) return [f, n / f]
  }
  return [1, n]
}
