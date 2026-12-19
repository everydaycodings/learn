# Combine two blocks of bytes: result[i] is a[i] XOR b[i].
# In Python XOR is the ^ operator, so 5 ^ 3 is 6.
def xor_blocks(a, b):
    return [x ^ y for x, y in zip(a, b)]
