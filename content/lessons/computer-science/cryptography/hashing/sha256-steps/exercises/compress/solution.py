def compress(H, w16):
    W = schedule(w16)
    v = list(H)
    for t in range(64):
        v = sha_round(v, K[t], W[t])
    return [(x + y) & 0xFFFFFFFF for x, y in zip(H, v)]
