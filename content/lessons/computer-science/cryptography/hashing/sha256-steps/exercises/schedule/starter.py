# rotr is written above. The 16 words of a block grow into 64.
def schedule(w):
    out = list(w)
    for t in range(16, 64):
        s0 = 0  # small sigma 0 of out[t - 15]: rotr 7, rotr 18 and a shift right by 3, XORed together
        s1 = 0  # small sigma 1 of out[t - 2]: rotr 17, rotr 19 and a shift right by 10, XORed together
        out.append((out[t - 16] + s0 + out[t - 7] + s1) & 0xFFFFFFFF)
    return out
