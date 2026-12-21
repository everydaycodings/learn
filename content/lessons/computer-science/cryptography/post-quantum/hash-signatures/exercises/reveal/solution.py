# sk[i] is the pair of secrets for bit position i. Return the secrets that sign these bits: one per position.
def reveal(sk, bits):
    return [sk[i][b] for i, b in enumerate(bits)]
