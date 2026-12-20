# Given primes p and q and a public exponent e, return [n, phi, d].
def make_keys(p, q, e):
    n = p * q
    phi = (p - 1) * (q - 1)
    return [n, phi, mod_inverse(e, phi)]
