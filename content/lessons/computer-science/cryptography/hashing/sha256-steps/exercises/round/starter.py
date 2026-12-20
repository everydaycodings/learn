# rotr, ch, maj, big_sigma0 and big_sigma1 are written above. v holds the eight variables a to h.
def sha_round(v, k, w):
    a, b, c, d, e, f, g, h = v
    t1 = 0  # h + big_sigma1(e) + ch(e, f, g) + k + w, kept to 32 bits
    t2 = 0  # big_sigma0(a) + maj(a, b, c), kept to 32 bits
    return [a, b, c, d, e, f, g, h]  # build the eight new variables from t1, t2 and the old ones
