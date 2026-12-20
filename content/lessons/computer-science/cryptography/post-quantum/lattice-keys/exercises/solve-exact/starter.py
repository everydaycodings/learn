# Solve A·s = b on the clock of q positions, using the first n rows (n = number of columns).
def solve_exact(A, b, q):
    n = len(A[0])
    m = [A[i][:] + [b[i]] for i in range(n)]  # each row followed by its b
    for c in range(n):
        pass  # 1. swap up a row with a non-zero entry in column c
        # 2. multiply that row by the inverse of the entry, so the entry becomes 1
        # 3. subtract multiples of it from every other row, so column c is 0 elsewhere
    return [row[n] for row in m]  # the last column holds s
