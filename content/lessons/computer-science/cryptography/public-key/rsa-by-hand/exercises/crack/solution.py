# n is the product of two different primes. Return them as [smaller, larger].
def crack(n):
    f = 2
    while f * f <= n:
        if n % f == 0:
            return [f, n // f]
        f += 1
    return [1, n]
