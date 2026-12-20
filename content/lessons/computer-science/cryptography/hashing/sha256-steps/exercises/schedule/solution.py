def schedule(w):
    out = list(w)
    for t in range(16, 64):
        s0 = rotr(out[t - 15], 7) ^ rotr(out[t - 15], 18) ^ (out[t - 15] >> 3)
        s1 = rotr(out[t - 2], 17) ^ rotr(out[t - 2], 19) ^ (out[t - 2] >> 10)
        out.append((out[t - 16] + s0 + out[t - 7] + s1) & 0xFFFFFFFF)
    return out
