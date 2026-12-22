# Return the ciphertext (1 + m * n) * r^n, remainder n * n.
# powmod is given above.
def encrypt(n, m, r):
    n2 = n * n
    return (1 + m * n) * powmod(r, n, n2) % n2
