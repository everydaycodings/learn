# Return the ciphertext (1 + m * n) * r^n, remainder n * n.
# powmod is given above.
def encrypt(n, m, r):
    n2 = n * n
    return 0  # not finished: multiply (1 + m * n) by r to the n (mod n2), then keep the remainder mod n2
