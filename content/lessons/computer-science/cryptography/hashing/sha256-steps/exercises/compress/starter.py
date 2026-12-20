# schedule, sha_round and the table K of 64 round constants are written above.
def compress(H, w16):
    W = schedule(w16)
    v = list(H)
    # TODO: 64 rounds, v = sha_round(v, K[t], W[t])
    # TODO: add each variable to the matching word of H, keeping 32 bits
    return v
