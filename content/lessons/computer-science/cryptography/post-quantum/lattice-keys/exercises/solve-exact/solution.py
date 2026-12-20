# Solve A·s = b on the clock of q positions, using the first n rows (n = number of columns).
def solve_exact(A, b, q):
    n = len(A[0])
    m = [A[i][:] + [b[i]] for i in range(n)]  # each row followed by its b
    for c in range(n):
        p = c
        while m[p][c] % q == 0:  # 1. swap up a row with a non-zero entry in column c
            p += 1
        m[c], m[p] = m[p], m[c]
        k = inverse(m[c][c], q)
        m[c] = [x * k % q for x in m[c]]  # 2. the entry becomes 1
        for r in range(n):
            if r != c:
                f = m[r][c]
                m[r] = [(x - f * y) % q for x, y in zip(m[r], m[c])]  # 3. column c is 0 elsewhere
    return [row[n] for row in m]  # the last column holds s
