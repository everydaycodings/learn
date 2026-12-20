# Add the chosen rows of A (that is u) and of b (that is v). A bit of 1 turns v half way round the clock.
# Return [u, v].
def encrypt_bit(A, b, bit, rows, q):
    u = [0, 0, 0, 0]
    v = bit * (q // 2)
    for i in range(len(A)):
        if rows[i]:
            for j in range(4):
                u[j] += A[i][j]
            v += b[i]
    return [[x % q for x in u], v % q]
