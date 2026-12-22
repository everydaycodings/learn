# Compare two lists of bytes without a branch on their contents: XOR each pair, OR the results together, and equal means the total is 0.
def constant_equal(a, b):
    diff = len(a) ^ len(b)
    for i in range(min(len(a), len(b))):
        diff |= a[i] ^ b[i]
    return diff == 0
