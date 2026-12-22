# Compare two lists of bytes without a branch on their contents: XOR each pair, OR the results together, and equal means the total is 0.
def constant_equal(a, b):
    diff = 0  # not finished: a list that is a prefix of the other must not count as equal. What should diff start from?
    for i in range(min(len(a), len(b))):
        diff |= a[i] ^ b[i]
    return diff == 0
