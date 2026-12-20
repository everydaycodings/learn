# b[i] = (row i of A, dotted with s) + e[i], all on the clock of q positions.
def make_b(A, s, e, q):
    return [(dot_mod(row, s, q) + e[i]) % q for i, row in enumerate(A)]
